package com.vajrapdf.studio.data.pdf

import android.content.Context
import android.net.Uri
import androidx.core.content.FileProvider
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.File
import java.io.FileOutputStream
import java.net.HttpURLConnection
import java.net.Inet4Address
import java.net.InetAddress
import java.net.URI
import java.net.URL

data class WindowsLanImportResult(
    val savedFile: File,
    val shareUri: Uri,
    val fileSizeBytes: Long
)

/**
 * Imports a Windows USB-DSC-signed PDF directly from the companion Windows Desktop DSC Signer
 * over the user's private Local Area Network (Wi-Fi) using a one-time QR pairing link.
 *
 * Security Invariants:
 * - Strictly allows ONLY RFC 1918 private LAN IPv4 hosts (192.168.x.x, 10.x.x.x, 172.16-31.x.x).
 * - Blocks all public internet domains/IPs so PDF or certificate data never touches any cloud server.
 * - Verifies the %PDF- magic header and confines saved filenames strictly inside app filesDir/windows_signed.
 */
class WindowsDscTransferClient(private val context: Context) {

    suspend fun downloadSignedPdfFromLocalWindowsPc(rawTransferUrl: String): Result<WindowsLanImportResult> =
        withContext(Dispatchers.IO) {
            runCatching {
                val trimmed = rawTransferUrl.trim()
                val parsedUri = URI(trimmed)

                require(parsedUri.scheme.equals("http", ignoreCase = true) || parsedUri.scheme.equals("https", ignoreCase = true)) {
                    "Only local HTTP/HTTPS transfer links from Windows DSC Signer are supported."
                }
                val host = parsedUri.host
                    ?: throw IllegalArgumentException("Invalid local transfer URL: missing Windows PC IP address.")

                require(isPrivateLanIpv4(host)) {
                    "Security Policy: Local Network Transfer only accepts private Wi-Fi LAN IPv4 addresses (192.168.x.x / 10.x.x.x / 172.16-31.x.x). External servers are blocked."
                }

                require(parsedUri.path == "/ukh-transfer/download") {
                    "Unrecognized Windows DSC transfer path."
                }

                val conn = (URL(trimmed).openConnection() as HttpURLConnection).apply {
                    requestMethod = "GET"
                    connectTimeout = 8_000
                    readTimeout = 20_000
                    instanceFollowRedirects = false
                }

                try {
                    val code = conn.responseCode
                    if (code == 403) {
                        throw SecurityException("Invalid or expired pairing token. Generate a fresh QR link on Windows DSC Signer.")
                    }
                    if (code == 410) {
                        throw IllegalStateException("Windows transfer session expired. Restart Local Wi-Fi Transfer on Windows.")
                    }
                    if (code != 200) {
                        throw IllegalStateException("Windows DSC PC returned HTTP $code.")
                    }

                    val outDir = File(context.filesDir, "windows_signed").apply { mkdirs() }
                    val rawFileName = extractSafeFileName(conn.getHeaderField("Content-Disposition"))
                    val outFile = File(outDir, rawFileName).canonicalFile
                    require(outFile.path.startsWith(outDir.canonicalPath + File.separator)) {
                        "Invalid destination filename."
                    }

                    conn.inputStream.use { input ->
                        val header = ByteArray(5)
                        val readHeader = input.read(header)
                        val headerStr = if (readHeader == 5) String(header, Charsets.US_ASCII) else ""
                        require(headerStr == "%PDF-") {
                            "Transferred file failed PDF header validation (%PDF-)."
                        }

                        FileOutputStream(outFile).use { output ->
                            output.write(header, 0, readHeader)
                            val buffer = ByteArray(16 * 1024)
                            var totalBytes = readHeader.toLong()
                            val maxPdfBytes = 100L * 1024L * 1024L
                            while (true) {
                                val n = input.read(buffer)
                                if (n == -1) break
                                totalBytes += n
                                if (totalBytes > maxPdfBytes) {
                                    outFile.delete()
                                    throw IllegalStateException("Transferred PDF exceeds 100 MB local transfer safety limit.")
                                }
                                output.write(buffer, 0, n)
                            }
                        }
                    }

                    val uri = FileProvider.getUriForFile(
                        context,
                        "${context.packageName}.fileprovider",
                        outFile
                    )

                    WindowsLanImportResult(
                        savedFile = outFile,
                        shareUri = uri,
                        fileSizeBytes = outFile.length()
                    )
                } finally {
                    conn.disconnect()
                }
            }
        }

    private fun isPrivateLanIpv4(host: String): Boolean {
        // Strictly reject hostnames/DNS lookups — require literal IPv4 on local Wi-Fi
        val ipv4Regex = Regex("^\\d{1,3}\\.\\d{1,3}\\.\\d{1,3}\\.\\d{1,3}$")
        if (!ipv4Regex.matches(host)) return false

        val addr = runCatching { InetAddress.getByName(host) }.getOrNull() as? Inet4Address ?: return false
        val b = addr.address
        val b0 = b[0].toInt() and 0xFF
        val b1 = b[1].toInt() and 0xFF
        return (b0 == 10) ||
            (b0 == 172 && b1 in 16..31) ||
            (b0 == 192 && b1 == 168)
    }

    private fun extractSafeFileName(contentDisposition: String?): String {
        val fallback = "Windows_DSC_Signed_${System.currentTimeMillis()}.pdf"
        if (contentDisposition.isNullOrBlank()) return fallback
        val match = Regex("filename=\"?([^\";]+)\"?").find(contentDisposition)
        val raw = match?.groupValues?.getOrNull(1)?.trim().orEmpty()
        val sanitized = raw.replace(Regex("[^a-zA-Z0-9._\\- ]"), "_")
        if (sanitized.isBlank()) return fallback
        return if (sanitized.endsWith(".pdf", ignoreCase = true)) sanitized else "$sanitized.pdf"
    }
}

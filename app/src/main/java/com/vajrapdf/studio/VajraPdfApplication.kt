package com.vajrapdf.studio

import android.app.Application
import com.tom_roush.pdfbox.android.PDFBoxResourceLoader
import com.vajrapdf.studio.data.local.AppDatabase
import com.vajrapdf.studio.data.local.UserPreferencesRepository
import com.vajrapdf.studio.data.pdf.PdfSignatureEngine
import com.vajrapdf.studio.data.pdf.PdfTextSearchEngine
import com.vajrapdf.studio.data.pdf.PdfToolkitRepository

class VajraPdfApplication : Application() {

    val database: AppDatabase by lazy { AppDatabase.getInstance(this) }
    val preferencesRepository: UserPreferencesRepository by lazy { UserPreferencesRepository(this) }
    val textSearchEngine: PdfTextSearchEngine by lazy { PdfTextSearchEngine(this) }
    val signatureEngine: PdfSignatureEngine by lazy { PdfSignatureEngine(this) }
    val toolkitRepository: PdfToolkitRepository by lazy { PdfToolkitRepository(this) }

    override fun onCreate() {
        super.onCreate()
        // Required once per process before invoking any pdfbox-android API
        PDFBoxResourceLoader.init(applicationContext)
    }
}

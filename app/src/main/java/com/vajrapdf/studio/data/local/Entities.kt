package com.vajrapdf.studio.data.local

import androidx.room.Entity
import androidx.room.PrimaryKey

@Entity(tableName = "recent_pdfs")
data class RecentPdfEntity(
    @PrimaryKey val uriString: String,
    val displayName: String,
    val pageCount: Int,
    val fileSizeBytes: Long,
    val lastOpenedEpochMs: Long,
    val lastPageIndex: Int = 0,
    val isSigned: Boolean = false
)

@Entity(tableName = "bookmarks")
data class BookmarkEntity(
    @PrimaryKey(autoGenerate = true) val id: Long = 0L,
    val documentUri: String,
    val documentName: String,
    val pageIndex: Int,
    val label: String,
    val createdEpochMs: Long
)

@Entity(tableName = "saved_signatures")
data class SavedSignatureEntity(
    @PrimaryKey(autoGenerate = true) val id: Long = 0L,
    val title: String,
    val type: String, // "DRAW", "TYPE_STAMP", "IMAGE", "PKCS12"
    val imageFilePath: String,
    val createdEpochMs: Long
)

package com.vajrapdf.studio.data.local

import androidx.room.Dao
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.Query
import kotlinx.coroutines.flow.Flow

@Dao
interface RecentPdfDao {
    @Query("SELECT * FROM recent_pdfs ORDER BY lastOpenedEpochMs DESC LIMIT 50")
    fun observeRecents(): Flow<List<RecentPdfEntity>>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsert(item: RecentPdfEntity)

    @Query("UPDATE recent_pdfs SET lastPageIndex = :pageIndex, lastOpenedEpochMs = :timestamp WHERE uriString = :uri")
    suspend fun updateLastPage(uri: String, pageIndex: Int, timestamp: Long)

    @Query("DELETE FROM recent_pdfs WHERE uriString = :uri")
    suspend fun deleteByUri(uri: String)
}

@Dao
interface BookmarkDao {
    @Query("SELECT * FROM bookmarks ORDER BY createdEpochMs DESC")
    fun observeAllBookmarks(): Flow<List<BookmarkEntity>>

    @Query("SELECT * FROM bookmarks WHERE documentUri = :uri ORDER BY pageIndex ASC")
    fun observeDocumentBookmarks(uri: String): Flow<List<BookmarkEntity>>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insert(bookmark: BookmarkEntity): Long

    @Query("DELETE FROM bookmarks WHERE id = :id")
    suspend fun deleteById(id: Long)

    @Query("DELETE FROM bookmarks WHERE documentUri = :uri AND pageIndex = :pageIndex")
    suspend fun deleteByDocumentAndPage(uri: String, pageIndex: Int)
}

@Dao
interface SavedSignatureDao {
    @Query("SELECT * FROM saved_signatures ORDER BY createdEpochMs DESC")
    fun observeSignatures(): Flow<List<SavedSignatureEntity>>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insert(signature: SavedSignatureEntity): Long

    @Query("DELETE FROM saved_signatures WHERE id = :id")
    suspend fun deleteById(id: Long)
}

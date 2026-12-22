/** B.10: object storage. Default: small base64 objects in Postgres (uploads table). */
import { randomUUID } from 'node:crypto'
import { db } from '../postgres/db'
import type { SqlClient } from '../postgres/sql'

export interface StoredUpload {
  key: string
  contentType: string
  dataBase64: string
  size: number
}

export interface NewUpload extends StoredUpload {
  ownerId: string
}

export interface ObjectStorage {
  put(upload: NewUpload): Promise<void>
  /** Only the owner's uploads are returned. */
  get(key: string, ownerId: string): Promise<StoredUpload | null>
}

/** Postgres-backed storage: no external service, free on any Postgres. */
export class PostgresObjectStorage implements ObjectStorage {
  constructor(private readonly sql: () => SqlClient = db) {}

  async put({
    key,
    ownerId,
    contentType,
    dataBase64,
    size
  }: NewUpload): Promise<void> {
    await this.sql().query(
      `insert into uploads (key, owner_public_id, content_type, data_base64, size_bytes)
       values ($1, $2, $3, $4, $5)`,
      [key, ownerId, contentType, dataBase64, size]
    )
  }

  async get(key: string, ownerId: string): Promise<StoredUpload | null> {
    const [row] = await this.sql().query(
      `select key, content_type, data_base64, size_bytes from uploads
       where key = $1 and owner_public_id = $2`,
      [key, ownerId]
    )
    if (!row) return null
    return {
      key: String(row['key']),
      contentType: String(row['content_type']),
      dataBase64: String(row['data_base64']),
      size: Number(row['size_bytes'])
    }
  }
}

export const newUploadKey = (): string => randomUUID()

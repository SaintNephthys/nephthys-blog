/**
 * 작성 중인 글의 임시 저장 — 에디터가 저장 전에 닫히거나 새로고침돼도 이어서 쓸 수 있게 한다.
 * 장면이 든 글은 하나가 2MB를 넘어 localStorage(약 5MB)에 담기 어려우므로 IndexedDB를 쓴다.
 */
import type { EditorPost } from './editorApi'

export interface EditorBackup {
  /** post:<slug> 저장된 글의 작업 · new:<시각> 저장 전인 새 글 · copy:<시각> 파일 내용을 불러오며 따로 남긴 작업 */
  key: string
  /** 저장된 글의 주소, 새 글은 null */
  savedSlug: string | null
  /** 작업을 시작할 때의 파일 판, 새 글은 null */
  version: string | null
  form: EditorPost
  savedAt: number
}

const DB_NAME = 'nephthys-editor'
const STORE = 'backups'

let opening: Promise<IDBDatabase> | null = null

function openDb(): Promise<IDBDatabase> {
  opening ??= new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1)
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'key' })
    req.onsuccess = () => {
      // 브라우저가 연결을 끊으면 다음 요청 때 다시 연다
      req.result.onclose = () => (opening = null)
      resolve(req.result)
    }
    req.onerror = () => reject(req.error)
  }).catch((err) => {
    opening = null
    throw err
  })
  return opening
}

async function run<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openDb()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, mode)
    const req = work(tx.objectStore(STORE))
    tx.oncomplete = () => resolve(req.result)
    tx.onerror = () => reject(tx.error)
    tx.onabort = () => reject(tx.error)
  })
}

export const postBackupKey = (slug: string) => `post:${slug}`

export async function putBackup(backup: EditorBackup): Promise<void> {
  await run('readwrite', (store) => store.put(backup))
}

export function getBackup(key: string): Promise<EditorBackup | undefined> {
  return run<EditorBackup | undefined>('readonly', (store) => store.get(key))
}

export async function deleteBackup(key: string): Promise<void> {
  await run('readwrite', (store) => store.delete(key))
}

/** 최근 작업부터 */
export async function listBackups(): Promise<EditorBackup[]> {
  const all = await run<EditorBackup[]>('readonly', (store) => store.getAll())
  return all.sort((a, b) => b.savedAt - a.savedAt)
}

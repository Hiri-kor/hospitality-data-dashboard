export const STORAGE_KEY = '11-pjt.posts'
export const POST_LIMITS = { title: 100, content: 4000, comment: 600, image: 1_200_000 }

function object(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function validId(value) {
  return (typeof value === 'string' && value.trim() !== '') || Number.isSafeInteger(value)
}

function normalizePost(post) {
  if (!object(post) || !validId(post.id) || !validId(post.itemId) ||
      typeof post.title !== 'string' || typeof post.content !== 'string') {
    throw new TypeError('게시글 형식 오류')
  }
  if (post.comments != null && !Array.isArray(post.comments)) throw new TypeError('댓글 목록 형식 오류')
  const comments = (post.comments ?? []).map((comment, index) => {
    if (!object(comment) || typeof comment.content !== 'string') throw new TypeError('댓글 형식 오류')
    return { ...comment, id: String(comment.id ?? `${post.id}-comment-${index}`) }
  })
  return { ...post, id: String(post.id), itemId: String(post.itemId), comments }
}

export function readPosts(storage) {
  let raw
  try {
    raw = storage.getItem(STORAGE_KEY)
  } catch {
    throw new Error('브라우저 저장소에 접근할 수 없습니다. 이 브라우저의 사이트 저장 설정을 확인해 주세요.')
  }
  if (raw === null) return []
  try {
    const value = JSON.parse(raw)
    if (!Array.isArray(value)) throw new TypeError('게시글 목록 형식 오류')
    const posts = value.map(normalizePost)
    if (new Set(posts.map((post) => post.id)).size !== posts.length) throw new TypeError('중복 게시글 ID')
    return posts
  } catch {
    throw new Error('저장된 게시글의 형식을 읽을 수 없습니다. 원본을 보존하기 위해 글과 댓글 저장을 일시 중지했습니다.')
  }
}

export function savePosts(storage, posts) {
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(posts))
  } catch (error) {
    if (error.name === 'QuotaExceededError') {
      throw new Error('브라우저 저장 공간이 부족합니다. 차트 첨부를 제거하거나 공간을 확보한 뒤 다시 저장해 주세요.')
    }
    throw new Error('브라우저 저장에 실패했습니다. 작성한 내용이 입력란에 남아 있습니다.')
  }
}

export function validateText(value, label, limit) {
  const trimmed = typeof value === 'string' ? value.trim() : ''
  if (!trimmed) throw new Error(`${label}을(를) 입력해 주세요.`)
  if (trimmed.length > limit) throw new Error(`${label}은(는) ${limit.toLocaleString('ko-KR')}자까지 입력할 수 있습니다.`)
  return trimmed
}

export function isChartAttachment(value) {
  return object(value) && typeof value.dataUrl === 'string' &&
    value.dataUrl.length <= POST_LIMITS.image && /^data:image\/png;base64,[A-Za-z0-9+/]+=*$/.test(value.dataUrl)
}

export function createStoredPost(posts, draft) {
  const title = validateText(draft.title, '제목', POST_LIMITS.title)
  const content = validateText(draft.content, '본문', POST_LIMITS.content)
  if (!validId(draft.itemId)) throw new Error('연결할 항목이 필요합니다.')
  if (draft.attachment && !isChartAttachment(draft.attachment)) throw new Error('첨부할 차트 이미지의 형식이나 크기를 확인해 주세요.')
  const itemId = String(draft.itemId)
  if (posts.some((post) => post.itemId === itemId && post.title === title && post.content === content)) {
    throw new Error('같은 항목에 동일한 제목과 내용의 게시글이 이미 있습니다.')
  }
  const record = {
    id: globalThis.crypto.randomUUID(), itemId, title, content,
    createdAt: new Date().toISOString(), comments: [],
    ...(draft.attachment ? { attachment: draft.attachment } : {}),
  }
  return { record, next: [record, ...posts] }
}

export function addPostComment(posts, { postId, content: input }) {
  const content = validateText(input, '댓글 내용', POST_LIMITS.comment)
  const post = posts.find((entry) => entry.id === String(postId))
  if (!post) throw new Error('댓글을 남길 게시글을 찾을 수 없습니다.')
  if (post.comments.some((comment) => comment.content === content)) throw new Error('같은 내용의 댓글이 이미 있습니다.')
  const record = { id: globalThis.crypto.randomUUID(), content, createdAt: new Date().toISOString() }
  const next = posts.map((entry) => entry === post ? { ...post, comments: [...post.comments, record] } : entry)
  return { record, next }
}

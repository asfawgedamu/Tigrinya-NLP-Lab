import {
  collection, addDoc, updateDoc, onSnapshot, query, serverTimestamp, Timestamp, deleteDoc, doc, limit, getDocs, where
} from 'firebase/firestore';
import { cleanText, confirmed, db, ensureVisitor } from './firebase';

export interface NewsletterSubscriber {
  id: string;
  email: string;
  active: boolean;
  createdAtMs: number;
}

export interface NewsletterDispatchLog {
  id: string;
  articleId: string;
  articleTitle: string;
  issueNumber: number;
  recipientCount: number;
  status: 'sent' | 'pending' | 'failed';
  dispatchedAt: string;
  createdAtMs: number;
}

export interface NewsletterArticle {
  id: string;
  title: string;
  issueNumber: number;
  summary: string;
  content: string;
  imageUrl?: string;
  category: string;
  readTime: string;
  createdAtMs: number;
  publishedDate: string;
  emailSentAt?: string;
  dispatchStatus?: 'sent' | 'pending' | 'failed';
  recipientCount?: number;
}

const WORDS_PER_MINUTE = 215;

/** Count readable words while ignoring HTML tags, markdown images/base64 payloads, and formatting symbols. */
export function calculateWordCount(content: string): number {
  if (!content) return 0;
  const plain = content
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ') // strip markdown images (including base64 data URLs)
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1') // keep only link text
    .replace(/<[^>]*>?/gm, ' ') // strip HTML tags
    .replace(/^#{1,6}\s+/gm, '') // strip heading markers
    .replace(/^>\s+/gm, '') // strip blockquote markers
    .replace(/^[-*+]\s+/gm, '') // strip bullet markers
    .replace(/^\d+\.\s+/gm, '') // strip numbered list markers
    .replace(/[*_`~]+/g, ' ') // strip inline emphasis/code markers
    .trim();
  if (!plain) return 0;
  return plain.split(/\s+/).filter(Boolean).length;
}

/** Automatically compute reading time from readable article content. */
export function calculateReadTime(content: string): string {
  const words = calculateWordCount(content);
  const minutes = Math.max(1, Math.ceil(words / WORDS_PER_MINUTE));
  return `${minutes} min read`;
}

/** Verify image URLs are safe http(s) links or allowed base64 image data URIs. */
export function isSafeNewsletterImageUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return true;
  if (/^data:image\/(webp|png|jpeg|jpg|gif);base64,/i.test(trimmed)) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

// Optimized image compression for fast page loading and staying well under Firestore's 1 MB document limit.
export function compressImageFile(file: File, maxWidth = 800, quality = 0.72): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let width = img.width;
        let height = img.height;
        if (width > maxWidth) {
          height = Math.round((height * maxWidth) / width);
          width = maxWidth;
        }
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Could not process image in this browser.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/webp', quality));
      };
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.src = e.target?.result as string;
    };
    reader.onerror = () => reject(new Error('Could not read image file.'));
    reader.readAsDataURL(file);
  });
}

function estimateByteSize(obj: Record<string, unknown>): number {
  try {
    return new Blob([JSON.stringify(obj)]).size;
  } catch {
    return JSON.stringify(obj).length;
  }
}

const MAX_DOC_BYTES = 900_000; // Leave headroom under Firestore's 1 MiB document cap.

function normalizeArticleInput(input: {
  title: string;
  issueNumber: number;
  summary: string;
  content: string;
  imageUrl?: string;
  category: string;
}) {
  const title = cleanText(input.title);
  const summary = cleanText(input.summary);
  const content = input.content.trim();
  const category = cleanText(input.category || 'NLP Research') || 'NLP Research';
  const issueNumber = Math.max(1, Math.floor(Number(input.issueNumber) || 1));
  const imageUrl = input.imageUrl?.trim() ?? '';

  if (!title) throw new Error('Please enter an issue title.');
  if (title.length > 200) throw new Error('Issue title must be 200 characters or fewer.');
  if (!summary) throw new Error('Please enter a short summary for the archive card.');
  if (summary.length > 500) throw new Error('Summary must be 500 characters or fewer.');
  if (!content) throw new Error('Please write article content before saving.');
  if (content.length > 50000) throw new Error('Article content is too large (max 50,000 characters).');
  if (category.length > 50) throw new Error('Category must be 50 characters or fewer.');
  if (imageUrl && !isSafeNewsletterImageUrl(imageUrl)) {
    throw new Error('Cover image must be a valid https:// URL or an uploaded image file.');
  }

  return {
    title,
    issueNumber,
    summary,
    content,
    category,
    imageUrl,
    readTime: calculateReadTime(content),
  };
}

export function subscribeNewsletterArticles(onData: (items: NewsletterArticle[]) => void, onError: (e: unknown) => void) {
  return onSnapshot(query(collection(db, 'newsletterArticles'), limit(100)), (snap) => {
    const items: NewsletterArticle[] = snap.docs.map((d) => {
      const x = d.data() as Record<string, any>;
      const content = String(x.content ?? '');
      return {
        id: d.id,
        title: x.title ?? 'Untitled Issue',
        issueNumber: Number(x.issueNumber ?? 1),
        summary: x.summary ?? '',
        content,
        imageUrl: x.imageUrl || undefined,
        category: x.category ?? 'NLP Research',
        readTime: calculateReadTime(content),
        createdAtMs: x.createdAt instanceof Timestamp ? x.createdAt.toMillis() : Date.now(),
        publishedDate: x.publishedDate ?? new Date().toLocaleDateString(),
        emailSentAt: x.emailSentAt || undefined,
        dispatchStatus: x.dispatchStatus || undefined,
        recipientCount: x.recipientCount || undefined,
      };
    });
    items.sort((a, b) => b.createdAtMs - a.createdAtMs || b.issueNumber - a.issueNumber);
    onData(items);
  }, onError);
}

export function subscribeSubscribers(onData: (items: NewsletterSubscriber[]) => void, onError: (e: unknown) => void) {
  return onSnapshot(query(collection(db, 'subscribers'), limit(500)), (snap) => {
    const items: NewsletterSubscriber[] = snap.docs.map((d) => {
      const x = d.data() as Record<string, any>;
      return {
        id: d.id,
        email: x.email ?? '',
        active: x.active !== false,
        createdAtMs: x.createdAt instanceof Timestamp ? x.createdAt.toMillis() : Date.now(),
      };
    });
    onData(items);
  }, onError);
}

export function subscribeDispatchLogs(onData: (items: NewsletterDispatchLog[]) => void, onError: (e: unknown) => void) {
  return onSnapshot(query(collection(db, 'newsletterDispatches'), limit(50)), (snap) => {
    const items: NewsletterDispatchLog[] = snap.docs.map((d) => {
      const x = d.data() as Record<string, any>;
      return {
        id: d.id,
        articleId: x.articleId ?? '',
        articleTitle: x.articleTitle ?? '',
        issueNumber: Number(x.issueNumber ?? 1),
        recipientCount: Number(x.recipientCount ?? 0),
        status: x.status ?? 'pending',
        dispatchedAt: x.dispatchedAt ?? new Date().toLocaleString(),
        createdAtMs: x.createdAt instanceof Timestamp ? x.createdAt.toMillis() : Date.now(),
      };
    });
    items.sort((a, b) => b.createdAtMs - a.createdAtMs);
    onData(items);
  }, onError);
}

export async function subscribeEmail(email: string): Promise<{ savedRemote: boolean }> {
  const cleanEmail = cleanText(email).toLowerCase();
  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new Error('Please enter a valid email address.');
  }

  let savedRemote = false;
  let authorUid = 'visitor';
  try {
    const user = await ensureVisitor();
    authorUid = user.uid;
  } catch { /* Anonymous sign-in optional for subscriber doc */ }

  await confirmed(addDoc(collection(db, 'subscribers'), {
    email: cleanEmail,
    active: true,
    createdAt: serverTimestamp(),
    authorUid,
  }));
  savedRemote = true;

  return { savedRemote };
}

export async function unsubscribeEmail(email: string): Promise<void> {
  const cleanEmail = cleanText(email).toLowerCase();
  const q = query(collection(db, 'subscribers'), where('email', '==', cleanEmail));
  const snap = await getDocs(q);
  for (const d of snap.docs) {
    await updateDoc(doc(db, 'subscribers', d.id), { active: false });
  }
}

export async function dispatchNewsletterToSubscribers(articleId: string, article: NewsletterArticle): Promise<number> {
  const subSnap = await getDocs(collection(db, 'subscribers'));
  const activeSubs: NewsletterSubscriber[] = [];
  subSnap.forEach((d) => {
    const x = d.data();
    if (x.active !== false && x.email) {
      activeSubs.push({ id: d.id, email: x.email, active: true, createdAtMs: 0 });
    }
  });

  const recipientCount = activeSubs.length;
  const dispatchTimestamp = new Date().toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });

  // Email provider API keys must live strictly on a server/Cloud Function, never in browser code.
  // Until a server-side dispatch endpoint is wired up, record the queue entry honestly as 'pending'.
  await confirmed(updateDoc(doc(db, 'newsletterArticles', articleId), {
    emailSentAt: dispatchTimestamp,
    dispatchStatus: 'pending',
    recipientCount,
  }));

  await confirmed(addDoc(collection(db, 'newsletterDispatches'), {
    articleId,
    articleTitle: article.title,
    issueNumber: article.issueNumber,
    recipientCount,
    status: 'pending',
    dispatchedAt: dispatchTimestamp,
    createdAt: serverTimestamp(),
  }));

  return recipientCount;
}

export async function publishNewsletterArticle(input: {
  title: string;
  issueNumber: number;
  summary: string;
  content: string;
  imageUrl?: string;
  category: string;
  sendEmailOnPublish?: boolean;
}): Promise<void> {
  const clean = normalizeArticleInput(input);
  const data: Record<string, unknown> = {
    title: clean.title,
    issueNumber: clean.issueNumber,
    summary: clean.summary,
    content: clean.content,
    category: clean.category,
    readTime: clean.readTime,
    createdAt: serverTimestamp(),
    publishedDate: new Date().toLocaleDateString(undefined, { dateStyle: 'medium' }),
    dispatchStatus: 'pending',
    recipientCount: 0,
  };
  if (clean.imageUrl) data.imageUrl = clean.imageUrl;

  if (estimateByteSize(data) > MAX_DOC_BYTES) {
    throw new Error('This issue (with embedded images) is too large to save. Try a smaller cover image or external image URL.');
  }

  const docRef = await confirmed(addDoc(collection(db, 'newsletterArticles'), data));

  if (input.sendEmailOnPublish) {
    const articleObj: NewsletterArticle = {
      id: docRef.id,
      title: clean.title,
      issueNumber: clean.issueNumber,
      summary: clean.summary,
      content: clean.content,
      imageUrl: clean.imageUrl || undefined,
      category: clean.category,
      readTime: clean.readTime,
      createdAtMs: Date.now(),
      publishedDate: new Date().toLocaleDateString(undefined, { dateStyle: 'medium' }),
    };
    try {
      await dispatchNewsletterToSubscribers(docRef.id, articleObj);
    } catch (err) {
      console.error('Error queueing newsletter dispatch:', err);
    }
  }
}

export async function updateNewsletterArticle(id: string, input: {
  title: string;
  issueNumber: number;
  summary: string;
  content: string;
  imageUrl?: string;
  category: string;
}): Promise<void> {
  const clean = normalizeArticleInput(input);
  const data: Record<string, unknown> = {
    title: clean.title,
    issueNumber: clean.issueNumber,
    summary: clean.summary,
    content: clean.content,
    category: clean.category,
    readTime: clean.readTime,
  };
  if (input.imageUrl !== undefined) data.imageUrl = clean.imageUrl;

  if (estimateByteSize(data) > MAX_DOC_BYTES) {
    throw new Error('This issue (with embedded images) is too large to save. Try a smaller cover image or external image URL.');
  }

  await confirmed(updateDoc(doc(db, 'newsletterArticles', id), data));
}

export async function deleteNewsletterArticle(id: string): Promise<void> {
  await confirmed(deleteDoc(doc(db, 'newsletterArticles', id)));
}

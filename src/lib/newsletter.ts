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

export function calculateReadTime(content: string): string {
  const words = content.replace(/<[^>]*>?/gm, '').trim().split(/\s+/).filter(Boolean).length;
  const minutes = Math.max(1, Math.ceil(words / 215));
  return `${minutes} min read`;
}

// Optimized image compression for fast page loading and low memory footprint
export function compressImageFile(file: File, maxWidth = 800, quality = 0.75): Promise<string> {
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
        if (!ctx) { resolve(e.target?.result as string || ''); return; }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/webp', quality));
      };
      img.onerror = reject;
      img.src = e.target?.result as string;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export function subscribeNewsletterArticles(onData: (items: NewsletterArticle[]) => void, onError: (e: unknown) => void) {
  return onSnapshot(query(collection(db, 'newsletterArticles'), limit(100)), (snap) => {
    const items: NewsletterArticle[] = snap.docs.map((d) => {
      const x = d.data() as Record<string, any>;
      return {
        id: d.id,
        title: x.title ?? 'Untitled Issue',
        issueNumber: Number(x.issueNumber ?? 1),
        summary: x.summary ?? '',
        content: x.content ?? '',
        imageUrl: x.imageUrl || undefined,
        category: x.category ?? 'NLP Research',
        readTime: x.readTime || calculateReadTime(x.content ?? ''),
        createdAtMs: x.createdAt instanceof Timestamp ? x.createdAt.toMillis() : Date.now(),
        publishedDate: x.publishedDate ?? new Date().toLocaleDateString(),
        emailSentAt: x.emailSentAt || undefined,
        dispatchStatus: x.dispatchStatus || undefined,
        recipientCount: x.recipientCount || undefined,
      };
    });
    items.sort((a, b) => b.createdAtMs - a.createdAtMs);
    onData(items);
  }, onError);
}

export function subscribeSubscribers(onData: (items: NewsletterSubscriber[]) => void, onError: (e: unknown) => void) {
  const getCombinedSubs = (firestoreSubs: NewsletterSubscriber[]): NewsletterSubscriber[] => {
    try {
      const local = JSON.parse(localStorage.getItem('tdi_subscribers') || '[]') as string[];
      const existingEmails = new Set(firestoreSubs.map(s => s.email));
      const combined = [...firestoreSubs];
      local.forEach((email, idx) => {
        if (!existingEmails.has(email)) {
          combined.push({
            id: `local_${idx}_${email}`,
            email,
            active: true,
            createdAtMs: Date.now(),
          });
        }
      });
      return combined;
    } catch {
      return firestoreSubs;
    }
  };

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
    onData(getCombinedSubs(items));
  }, () => {
    const local = JSON.parse(localStorage.getItem('tdi_subscribers') || '[]') as string[];
    const fallbackItems: NewsletterSubscriber[] = local.map((email, idx) => ({
      id: `local_${idx}_${email}`,
      email,
      active: true,
      createdAtMs: Date.now(),
    }));
    onData(fallbackItems);
  });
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
        status: x.status ?? 'sent',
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

  try {
    await confirmed(addDoc(collection(db, 'subscribers'), {
      email: cleanEmail,
      active: true,
      createdAt: serverTimestamp(),
      authorUid,
    }));
    savedRemote = true;
  } catch (err) {
    console.warn('Firestore remote subscriber sync failed:', err);
  }

  // Keep a local marker only as a convenience cache for the current browser
  try {
    const local = JSON.parse(localStorage.getItem('tdi_subscribers') || '[]') as string[];
    if (!local.includes(cleanEmail)) {
      local.push(cleanEmail);
      localStorage.setItem('tdi_subscribers', JSON.stringify(local));
    }
  } catch { /* ignore storage errors */ }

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
  subSnap.forEach(d => {
    const x = d.data();
    if (x.active !== false && x.email) {
      activeSubs.push({ id: d.id, email: x.email, active: true, createdAtMs: 0 });
    }
  });

  const recipientCount = activeSubs.length;
  const dispatchTimestamp = new Date().toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });

  // Email provider API keys must live strictly on a server/Cloud Function, never in VITE_* browser code.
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
  readTime?: string;
  sendEmailOnPublish?: boolean;
}): Promise<void> {
  const content = input.content;
  const readTime = input.readTime?.trim() || calculateReadTime(content);
  const data: Record<string, unknown> = {
    title: cleanText(input.title),
    issueNumber: Number(input.issueNumber),
    summary: cleanText(input.summary),
    content,
    category: cleanText(input.category || 'NLP Research'),
    readTime,
    createdAt: serverTimestamp(),
    publishedDate: new Date().toLocaleDateString(undefined, { dateStyle: 'medium' }),
    dispatchStatus: 'pending',
    recipientCount: 0,
  };
  if (input.imageUrl?.trim()) data.imageUrl = input.imageUrl;

  const docRef = await confirmed(addDoc(collection(db, 'newsletterArticles'), data));

  if (input.sendEmailOnPublish !== false) {
    const articleObj: NewsletterArticle = {
      id: docRef.id,
      title: input.title,
      issueNumber: input.issueNumber,
      summary: input.summary,
      content,
      imageUrl: input.imageUrl,
      category: input.category,
      readTime,
      createdAtMs: Date.now(),
      publishedDate: new Date().toLocaleDateString(undefined, { dateStyle: 'medium' }),
    };
    try {
      await dispatchNewsletterToSubscribers(docRef.id, articleObj);
    } catch (err) {
      console.error('Error dispatching initial email:', err);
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
  readTime?: string;
}): Promise<void> {
  const content = input.content;
  const readTime = input.readTime?.trim() || calculateReadTime(content);
  const data: Record<string, unknown> = {
    title: cleanText(input.title),
    issueNumber: Number(input.issueNumber),
    summary: cleanText(input.summary),
    content,
    category: cleanText(input.category || 'NLP Research'),
    readTime,
  };
  if (input.imageUrl !== undefined) data.imageUrl = input.imageUrl || '';
  await confirmed(updateDoc(doc(db, 'newsletterArticles', id), data));
}

export async function deleteNewsletterArticle(id: string): Promise<void> {
  await confirmed(deleteDoc(doc(db, 'newsletterArticles', id)));
}

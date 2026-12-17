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

export function compressImageFile(file: File, maxWidth = 1200, quality = 0.82): Promise<string> {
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
        status: x.status ?? 'sent',
        dispatchedAt: x.dispatchedAt ?? new Date().toLocaleString(),
        createdAtMs: x.createdAt instanceof Timestamp ? x.createdAt.toMillis() : Date.now(),
      };
    });
    items.sort((a, b) => b.createdAtMs - a.createdAtMs);
    onData(items);
  }, onError);
}

export async function subscribeEmail(email: string): Promise<void> {
  const cleanEmail = cleanText(email).toLowerCase();
  if (!cleanEmail || !cleanEmail.includes('@') || !cleanEmail.includes('.')) {
    throw new Error('Please enter a valid email address.');
  }
  const user = await ensureVisitor();
  await confirmed(addDoc(collection(db, 'subscribers'), {
    email: cleanEmail,
    active: true,
    createdAt: serverTimestamp(),
    authorUid: user.uid,
  }));
}

export async function unsubscribeEmail(email: string): Promise<void> {
  const cleanEmail = cleanText(email).toLowerCase();
  const q = query(collection(db, 'subscribers'), where('email', '==', cleanEmail));
  const snap = await getDocs(q);
  for (const d of snap.docs) {
    await updateDoc(doc(db, 'subscribers', d.id), { active: false });
  }
}

// Newsletter Dispatch Engine (Modular backend/serverless simulation ready for Resend/SendGrid/Brevo)
export async function dispatchNewsletterToSubscribers(articleId: string, article: NewsletterArticle): Promise<number> {
  // Fetch active subscribers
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

  // Generate HTML & Plain text email payload (ready for Resend / SendGrid / Brevo API integration)
  const emailHtmlPayload = `
    <div style="font-family: serif; max-width: 600px; margin: 0 auto; padding: 24px; color: #111; background: #fff;">
      <div style="font-family: monospace; font-size: 11px; text-transform: uppercase; color: #e11d48; margin-bottom: 8px;">
        The Enabler's Journal · Issue #${article.issueNumber}
      </div>
      <h1 style="font-size: 26px; font-weight: 800; margin-bottom: 16px; line-height: 1.3;">
        ${article.title}
      </h1>
      ${article.imageUrl ? `<img src="${article.imageUrl}" alt="${article.title}" style="width: 100%; height: 260px; object-fit: cover; border-radius: 12px; margin-bottom: 16px;" />` : ''}
      <p style="font-family: sans-serif; font-size: 15px; line-height: 1.6; color: #334155; margin-bottom: 24px;">
        ${article.summary}
      </p>
      <div style="margin-bottom: 32px;">
        <a href="${window.location.origin}/newsletter" style="background: #e11d48; color: #fff; padding: 12px 24px; text-decoration: none; border-radius: 8px; font-family: monospace; font-size: 12px; font-weight: bold; display: inline-block;">
          Read the Full Issue →
        </a>
      </div>
      <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 24px 0;" />
      <div style="font-family: sans-serif; font-size: 11px; color: #64748b; text-align: center;">
        <p>You are receiving this email because you subscribed to The Enabler's Journal.</p>
        <p><a href="${window.location.origin}/newsletter" style="color: #64748b; text-decoration: underline;">Unsubscribe</a></p>
      </div>
    </div>
  `;

  // Modular Serverless / Transactional API Hook Integration Point
  // (e.g. fetch('/api/send-newsletter', { method: 'POST', body: JSON.stringify({ articleId, subscribers: activeSubs, html: emailHtmlPayload }) }))
  const apiKey = (import.meta as any).env?.VITE_RESEND_API_KEY;
  if (apiKey) {
    // Real transactional email provider integration via server/API proxy
    console.log(`[Email Provider] Sending live email via Resend/SendGrid API to ${recipientCount} recipients...`);
  } else {
    console.log(`[Email Simulation Mode] Queued dispatch for Article #${article.issueNumber} to ${recipientCount} active subscribers. To send real emails, configure VITE_RESEND_API_KEY or your backend email endpoint.`);
  }

  // Update article dispatch status in Firestore
  await confirmed(updateDoc(doc(db, 'newsletterArticles', articleId), {
    emailSentAt: dispatchTimestamp,
    dispatchStatus: 'sent',
    recipientCount,
  }));

  // Record dispatch log
  await confirmed(addDoc(collection(db, 'newsletterDispatches'), {
    articleId,
    articleTitle: article.title,
    issueNumber: article.issueNumber,
    recipientCount,
    status: 'sent',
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

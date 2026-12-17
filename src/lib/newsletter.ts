import {
  collection, addDoc, onSnapshot, query, serverTimestamp, Timestamp, deleteDoc, doc, limit, orderBy
} from 'firebase/firestore';
import { cleanText, confirmed, db, ensureVisitor } from './firebase';

export interface NewsletterSubscriber {
  id: string;
  email: string;
  createdAtMs: number;
}

export interface NewsletterArticle {
  id: string;
  title: string;
  issueNumber: number;
  summary: string;
  content: string;
  imageUrl?: string;
  category: 'NLP Research' | 'Engineering' | 'AI Training' | 'Enterprise Systems';
  readTime: string;
  createdAtMs: number;
  publishedDate: string;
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
        readTime: x.readTime ?? '5 min read',
        createdAtMs: x.createdAt instanceof Timestamp ? x.createdAt.toMillis() : Date.now(),
        publishedDate: x.publishedDate ?? new Date().toLocaleDateString(),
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
    createdAt: serverTimestamp(),
    authorUid: user.uid,
  }));
}

export async function publishNewsletterArticle(input: {
  title: string;
  issueNumber: number;
  summary: string;
  content: string;
  imageUrl?: string;
  category: NewsletterArticle['category'];
  readTime: string;
}): Promise<void> {
  const data: Record<string, unknown> = {
    title: cleanText(input.title),
    issueNumber: Number(input.issueNumber),
    summary: cleanText(input.summary),
    content: input.content,
    category: input.category,
    readTime: cleanText(input.readTime),
    createdAt: serverTimestamp(),
    publishedDate: new Date().toLocaleDateString(undefined, { dateStyle: 'medium' }),
  };
  if (input.imageUrl?.trim()) data.imageUrl = cleanText(input.imageUrl);
  await confirmed(addDoc(collection(db, 'newsletterArticles'), data));
}

export async function deleteNewsletterArticle(id: string): Promise<void> {
  await confirmed(deleteDoc(doc(db, 'newsletterArticles', id)));
}

// 통합 건의사항 허브(FeedbackHub) B안 — 직접 API/하이브리드 소통함 클라이언트 (디모데 ad4f3bf 패턴)
// 주의: 실제 앱 키(fbk_...)는 모듈에 하드코딩하지 않고 createFeedbackHubClient({ appKey })로 주입합니다.

export type FeedbackCategory = '기능제안' | '버그제보' | '불편사항' | '기타';

export interface FeedbackAttachmentDraft {
  fileName: string;
  mimeType: string;
  dataBase64: string;
  previewUrl: string;
}

export interface FeedbackReplyItem {
  id: string;
  content: string;
  author_name: string;
  created_at: string;
}

export interface FeedbackAttachmentView {
  id: string;
  fileName: string;
  url: string;
}

export interface MyFeedbackItem {
  id: string;
  category: string;
  title: string;
  content: string;
  status: string;
  device_model: string;
  page_path: string;
  attachments: FeedbackAttachmentView[];
  hasUnreadReply: boolean;
  has_unread_reply: boolean;
  created_at: string;
  replies: FeedbackReplyItem[];
}

export interface FeedbackHubClientConfig {
  appKey: string;
  hubUrl?: string;
  appName?: string;
  affiliation?: string;
  senderTokenKey?: string;
  fetchImpl?: typeof fetch;
}

export function getOrCreateSenderToken(storageKey = 'fb_sender_token'): string {
  try {
    if (typeof localStorage !== 'undefined') {
      let token = localStorage.getItem(storageKey);
      if (!token || token.trim().length < 8) {
        token = crypto.randomUUID();
        localStorage.setItem(storageKey, token);
      }
      return token.trim();
    }
  } catch {
    // Fallback to ephemeral UUID
  }
  return crypto.randomUUID();
}

export function detectDefaultDeviceModel(
  ua: string = typeof navigator !== 'undefined' ? navigator.userAgent : '',
  maxTouch: number = typeof navigator !== 'undefined' ? navigator.maxTouchPoints || 0 : 0
): string {
  let device = 'PC';
  if (/iPad/i.test(ua) || (/Macintosh/i.test(ua) && maxTouch > 1)) {
    device = '아이패드';
  } else if (/iPhone/i.test(ua)) {
    const ver = ua.match(/OS (\d+)_(\d+)/);
    device = ver ? `아이폰 iOS ${ver[1]}.${ver[2]}` : '아이폰';
  } else if (/Android/i.test(ua)) {
    const modelMatch = ua.match(/Android\s[\d.]+;\s*([^;)]+)/i);
    const rawModel = modelMatch?.[1]?.replace(/\s*Build\/.*/i, '').trim() || '';
    if (/SM-|SAMSUNG|Galaxy/i.test(rawModel) || /SM-|SAMSUNG|Galaxy/i.test(ua)) {
      device = rawModel && /^SM-/i.test(rawModel) ? `갤럭시 ${rawModel}` : '갤럭시';
    } else {
      device = rawModel && rawModel.toLowerCase() !== 'k' ? rawModel : '안드로이드';
    }
  } else if (/Windows/i.test(ua)) {
    device = 'Windows PC';
  } else if (/Macintosh|Mac OS X/i.test(ua)) {
    device = 'Mac';
  }

  let browser = '';
  if (/KAKAOTALK/i.test(ua)) browser = '카카오톡 인앱';
  else if (/NAVER\(|NAVER/i.test(ua)) browser = '네이버 앱';
  else if (/SamsungBrowser/i.test(ua)) browser = '삼성 인터넷';
  else if (/Whale\//i.test(ua)) browser = '네이버 웨일';
  else if (/Edg(?:e|A|iOS)?\//i.test(ua)) browser = 'Edge';
  else if (/CriOS|Chrome\//i.test(ua)) browser = 'Chrome';
  else if (/Safari\//i.test(ua)) browser = 'Safari';

  return browser ? `${device} · ${browser}` : device;
}

export async function refineDeviceModelWithClientHints(): Promise<string | null> {
  if (typeof navigator === 'undefined') return null;
  const nav = navigator as Navigator & {
    userAgentData?: { getHighEntropyValues?: (hints: string[]) => Promise<{ model?: string }> };
  };
  if (!nav.userAgentData?.getHighEntropyValues) return null;
  try {
    const hints = await nav.userAgentData.getHighEntropyValues(['model']);
    const model = String(hints?.model || '').trim();
    if (!model) return null;
    const parts = detectDefaultDeviceModel().split(' · ');
    const pretty = /^SM-/i.test(model) ? `갤럭시 ${model}` : model;
    return parts[1] ? `${pretty} · ${parts[1]}` : pretty;
  } catch {
    return null;
  }
}

export async function compressFeedbackImage(
  file: File,
  maxWidth = 1280,
  quality = 0.82
): Promise<FeedbackAttachmentDraft> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      let { width, height } = img;
      if (width > maxWidth) {
        height = Math.round((height * maxWidth) / width);
        width = maxWidth;
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('이미지를 처리할 수 없습니다.'));
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);

      let dataUrl = canvas.toDataURL('image/webp', quality);
      if (!dataUrl.startsWith('data:image/webp')) {
        dataUrl = canvas.toDataURL('image/jpeg', quality);
      }
      const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
      if (!match) {
        reject(new Error('이미지 변환에 실패했습니다.'));
        return;
      }
      const mimeType = match[1];
      const dataBase64 = match[2];
      const ext = mimeType === 'image/webp' ? 'webp' : 'jpg';
      const baseName = file.name ? file.name.replace(/\.[^.]+$/, '') : `screenshot-${Date.now()}`;

      resolve({
        fileName: `${baseName}.${ext}`,
        mimeType,
        dataBase64,
        previewUrl: dataUrl,
      });
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('이미지를 불러올 수 없습니다.'));
    };
    img.src = objectUrl;
  });
}

// 허브 API의 camelCase / snake_case 답변·첨부 필드를 단일 구조로 정규화
export function normalizeFeedbackItem(raw: Record<string, unknown>): MyFeedbackItem {
  const rawReplies = Array.isArray(raw.replies)
    ? (raw.replies as Array<Record<string, unknown>>)
    : [];
  const replies: FeedbackReplyItem[] = rawReplies
    .map((r) => ({
      id: String(r.id ?? ''),
      content: String(r.message ?? r.content ?? '').trim(),
      author_name: String(r.author_name ?? r.authorName ?? '운영자 답변'),
      created_at: String(r.createdAt ?? r.created_at ?? ''),
    }))
    .filter((r) => Boolean(r.content));

  const rawAtts = Array.isArray(raw.attachments)
    ? (raw.attachments as Array<Record<string, unknown>>)
    : [];
  const attachments: FeedbackAttachmentView[] = rawAtts
    .filter((a) => typeof a.url === 'string' && /^https?:\/\//i.test(a.url))
    .map((a) => ({
      id: String(a.id ?? ''),
      fileName: String(a.fileName ?? a.file_name ?? '첨부 이미지'),
      url: String(a.url),
    }));

  const hasUnread = Boolean(raw.hasUnreadReply || raw.has_unread_reply);
  return {
    id: String(raw.id ?? ''),
    category: String(raw.category ?? '기능제안'),
    title: String(raw.title ?? ''),
    content: String(raw.content ?? ''),
    status: String(raw.status ?? '접수'),
    device_model: String(raw.deviceModel ?? raw.device_model ?? ''),
    page_path: String(raw.pagePath ?? raw.page_path ?? ''),
    attachments,
    hasUnreadReply: hasUnread,
    has_unread_reply: hasUnread,
    created_at: String(raw.createdAt ?? raw.created_at ?? ''),
    replies,
  };
}

export function createFeedbackHubClient(config: FeedbackHubClientConfig) {
  const appKey = String(config.appKey || '').trim();
  if (!appKey) {
    throw new Error('[feedback-hub] appKey가 필요합니다.');
  }
  const hubUrl = String(config.hubUrl || 'https://feedback-hub.h1s.workers.dev').replace(/\/+$/, '');
  const appName = config.appName || 'Web App';
  const affiliation = config.affiliation || appName;
  const senderTokenKey = config.senderTokenKey || 'fb_sender_token';
  const fetcher = config.fetchImpl || fetch;

  const headers = (withJson = false): Record<string, string> => ({
    ...(withJson ? { 'Content-Type': 'application/json' } : {}),
    'X-App-Key': appKey,
    'X-Sender-Token': getOrCreateSenderToken(senderTokenKey),
  });

  return {
    async fetchUnreadCount(): Promise<number> {
      try {
        const res = await fetcher(`${hubUrl}/api/v1/feedbacks/my?summaryOnly=1`, {
          headers: headers(false),
        });
        if (!res.ok) return 0;
        const data = (await res.json()) as { unreadCount?: unknown };
        return Number(data?.unreadCount ?? 0);
      } catch {
        return 0;
      }
    },

    async fetchMyFeedbacks(): Promise<{ items: MyFeedbackItem[]; unreadCount: number }> {
      const res = await fetcher(`${hubUrl}/api/v1/feedbacks/my`, {
        headers: headers(false),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        items?: Array<Record<string, unknown>>;
        unreadCount?: unknown;
      };
      if (!res.ok) {
        throw new Error(data?.error || '내 건의 목록을 불러오지 못했어요.');
      }
      const rawItems = Array.isArray(data?.items) ? data.items : [];
      return {
        items: rawItems.map(normalizeFeedbackItem),
        unreadCount: Number(data?.unreadCount ?? 0),
      };
    },

    async submitFeedback(params: {
      category: FeedbackCategory;
      title?: string;
      content: string;
      senderName: string;
      senderId: string;
      role?: string;
      deviceModel?: string;
      attachments?: Array<{ fileName: string; mimeType: string; dataBase64: string }>;
    }): Promise<{ feedbackId: string }> {
      const res = await fetcher(`${hubUrl}/api/v1/feedbacks`, {
        method: 'POST',
        headers: headers(true),
        body: JSON.stringify({
          category: params.category,
          title: (params.title || '').trim(),
          content: params.content,
          senderName: params.senderName,
          senderId: params.senderId,
          deviceModel: params.deviceModel || detectDefaultDeviceModel(),
          isAuthenticated: true,
          pageUrl: typeof window !== 'undefined' ? window.location.href : '',
          metadata: {
            viewport:
              typeof window !== 'undefined' ? `${window.innerWidth}x${window.innerHeight}` : '',
            pageTitle: typeof document !== 'undefined' ? document.title || appName : appName,
            role: params.role || '',
            affiliation,
          },
          attachments: params.attachments || [],
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string; feedbackId?: unknown };
      if (!res.ok) {
        throw new Error(data?.error || '건의사항 등록에 실패했어요.');
      }
      return { feedbackId: String(data?.feedbackId ?? '') };
    },

    async markReplyAsRead(feedbackId: string): Promise<void> {
      await fetcher(`${hubUrl}/api/v1/feedbacks/${encodeURIComponent(feedbackId)}/read`, {
        method: 'POST',
        headers: headers(false),
      });
    },
  };
}

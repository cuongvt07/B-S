'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { cn } from '@/lib/utils';

const WIDGET_SRC = 'https://sancashback.shop/widget.js';
const SITE = 'https://sancashback.shop';

// Link thương hiệu ở chân khối: mỗi trang VM24h trỏ cố định tới 1 trang của Săn Cashback (chọn theo đường dẫn),
// chữ neo khác nhau để Google phát hiện và hiểu các trang đó. Link này không gắn sponsored (2 site cùng chủ);
// các thẻ sản phẩm do widget vẽ vẫn gắn rel=sponsored qua data-rel.
const BRAND_LINKS: ReadonlyArray<readonly [string, string]> = [
  ['/', 'Săn Cashback – hoàn tiền Shopee, TikTok Shop'],
  ['/hoan-tien-shopee', 'Cách nhận hoàn tiền Shopee'],
  ['/cashback-la-gi', 'Cashback là gì? Săn cashback khi mua online'],
  ['/deals', 'Deal 1K Shopee hôm nay'],
  ['/vouchers', 'Mã giảm giá Shopee hôm nay'],
  ['/hoan-tien-tiktok-shop', 'Hoàn tiền khi mua TikTok Shop'],
  ['/web-hoan-tien-uy-tin', 'Chọn web hoàn tiền Shopee uy tín'],
];

function brandLinkFor(pathname: string) {
  let h = 0;
  for (let i = 0; i < pathname.length; i++) h = (h * 31 + pathname.charCodeAt(i)) >>> 0;
  const [path, text] = BRAND_LINKS[h % BRAND_LINKS.length];
  return { href: SITE + path, text };
}

interface CashbackAdProps {
  /** Xác suất hiển thị (0–1), quay ngẫu nhiên mỗi lần vào trang. */
  chance?: number;
  /** Số deal widget hiển thị (1–12). */
  limit?: number;
  className?: string;
}

/**
 * Khối "Deal Shopee hoàn tiền" của Săn Cashback. Gắn đúng embed code gốc
 * (thẻ <a> + script widget) nhưng chèn script ngay sau thẻ <a> của từng khối,
 * để widget vẫn render khi khối được thêm vào sau điều hướng client-side.
 */
export function CashbackAd({ chance = 1, limit = 4, className }: CashbackAdProps) {
  // Quay ngẫu nhiên phía client để không lệch hydration với HTML từ server.
  const [visible, setVisible] = useState(false);
  const [brand, setBrand] = useState(() => ({ href: SITE + '/', text: BRAND_LINKS[0][1] }));
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setBrand(brandLinkFor(window.location.pathname));
    setVisible(Math.random() < chance);
  }, [chance]);

  useEffect(() => {
    const el = ref.current;
    if (!visible || !el) return;
    const script = document.createElement('script');
    script.src = WIDGET_SRC;
    script.async = true;
    script.dataset.type = 'deals';
    // Ưu tiên deal có tiền hoàn dự kiến cao (deal 1K chỉ hoàn vài chục đồng, kém hấp dẫn)
    script.dataset.sort = 'cashback';
    script.dataset.limit = String(limit);
    script.dataset.theme = 'light';
    script.dataset.rel = 'sponsored';
    // Widget đọc thẻ <a> ngay trước script làm link chân khối.
    el.appendChild(script);
    return () => script.remove();
  }, [visible, limit]);

  if (!visible) return null;

  // Widget tự vẽ khung + margin inline 16px; bỏ margin đó để vị trí do trang quyết định.
  return (
    <aside className={cn('my-4 [&_.sancashback-widget-host]:!m-0', className)}>
      <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-ink-muted">
        Tài trợ
      </span>
      <div ref={ref}>
        <a href={brand.href} className="sancashback-widget" target="_blank" rel="noopener">
          {brand.text}
        </a>
      </div>
    </aside>
  );
}

interface InlineCashbackAdProps {
  children: React.ReactNode;
  chance?: number;
  /** Đoạn văn ngắn hơn số ký tự này không được chọn làm điểm chèn. */
  minParagraphLength?: number;
  className?: string;
}

/**
 * Bọc một khối nội dung (mô tả, bài viết...) và chèn quảng cáo vào sau một
 * đoạn <p> ngẫu nhiên bên trong. Không có đoạn phù hợp thì đặt cuối khối.
 */
export function InlineCashbackAd({
  children,
  chance = 1,
  minParagraphLength = 40,
  className,
}: InlineCashbackAdProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [host, setHost] = useState<HTMLElement | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || Math.random() >= chance) return;

    const paragraphs = Array.from(container.querySelectorAll('p')).filter(
      (p) => (p.textContent ?? '').trim().length >= minParagraphLength
    );
    // Bỏ đoạn cuối để quảng cáo nằm giữa nội dung chứ không dính đuôi.
    const candidates = paragraphs.length > 1 ? paragraphs.slice(0, -1) : paragraphs;
    const anchor = candidates[Math.floor(Math.random() * candidates.length)];

    const el = document.createElement('div');
    if (anchor) anchor.after(el);
    else container.appendChild(el);
    setHost(el);

    return () => {
      el.remove();
      setHost(null);
    };
  }, [chance, minParagraphLength]);

  return (
    <div ref={containerRef} className={className}>
      {children}
      {host && createPortal(<CashbackAd />, host)}
    </div>
  );
}

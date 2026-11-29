#!/usr/bin/env node
/*
 * natural-slides: スライドHTMLの点検・書き出し
 *
 *   node check_slides.js deck.html                 # 点検 + 各ページのPNG（deck と同じ場所の check/ に出力）
 *   node check_slides.js deck.html --out dir/      # PNG の出力先を指定
 *   node check_slides.js deck.html --pdf deck.pdf  # PDF も書き出す
 *   node check_slides.js deck.html --layout l.json # PPTX 変換用のレイアウト情報を書き出す（build_pptx.py に渡す）
 *   node check_slides.js deck.html --no-png        # PNG を出さない
 *
 * 点検の内容は references/design-rules.md に対応する。
 * エラー（ERROR）があれば終了コード 1。WARN は目で見て判断する。
 */
'use strict';
const fs = require('fs');
const path = require('path');

function loadPlaywright() {
  for (const name of ['playwright', 'playwright-core', '@playwright/test']) {
    try { return require(name); } catch (_) { /* next */ }
  }
  console.error('Playwright が見つかりません。`npm i playwright` するか、Playwright のある環境で実行してください。');
  process.exit(2);
}

function parseArgs(argv) {
  const a = { file: null, out: null, pdf: null, layout: null, png: true };
  for (let i = 0; i < argv.length; i++) {
    const v = argv[i];
    if (v === '--out') a.out = argv[++i];
    else if (v === '--pdf') a.pdf = argv[++i];
    else if (v === '--layout') a.layout = argv[++i];
    else if (v === '--no-png') a.png = false;
    else if (!a.file) a.file = v;
  }
  if (!a.file) { console.error('usage: node check_slides.js deck.html [--out dir] [--pdf file] [--layout file] [--no-png]'); process.exit(2); }
  return a;
}

/* ---------------- ブラウザ内で実行する関数 ---------------- */

// 点検
function lintInPage() {
  const W = 1920, H = 1080, SIDE = 240;
  const results = [];
  const parse = (c) => { if (!c) return null; let m = c.match(/rgba?\(([^)]+)\)/); if (m) { const p = m[1].split(/[,\s/]+/).filter(Boolean).map(Number); return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 }; } m = c.match(/color\(srgb\s+([^)]+)\)/); if (m) { const p = m[1].split(/[\s/]+/).filter(Boolean).map(Number); return { r: p[0] * 255, g: p[1] * 255, b: p[2] * 255, a: p.length > 3 ? p[3] : 1 }; } return null; };
  const same = (x, y) => x && y && Math.abs(x.r - y.r) < 3 && Math.abs(x.g - y.g) < 3 && Math.abs(x.b - y.b) < 3;
  const rootCS = getComputedStyle(document.documentElement);
  const probe = (v) => { const d = document.createElement('div'); d.style.color = v; document.body.appendChild(d); const c = parse(getComputedStyle(d).color); d.remove(); return c; };
  const MAIN = probe(rootCS.getPropertyValue('--main').trim() || '#2F3237');
  const ACCENT = probe('var(--accent)');
  const WHITE = { r: 255, g: 255, b: 255 };
  const visible = (el) => { const cs = getComputedStyle(el); if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity === 0) return false; const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
  const directText = (el) => Array.from(el.childNodes).filter(n => n.nodeType === 3).map(n => n.textContent).join('').trim();
  const inAny = (el, sel) => !!el.closest(sel);
  const label = (el) => { const c = (el.className && typeof el.className === 'string') ? '.' + el.className.trim().split(/\s+/).join('.') : ''; const t = (el.innerText || '').trim().replace(/\s+/g, ' ').slice(0, 24); return `<${el.tagName.toLowerCase()}${c}>${t ? ' 「' + t + '」' : ''}`; };
  const emoji = /\p{Extended_Pictographic}/u;
  const layoutOf = (s) => { const c = s.querySelector('.content'); if (!c || !c.firstElementChild) return s.classList.contains('cover') ? 'cover' : '(なし)'; return (c.firstElementChild.className || c.firstElementChild.tagName).toString().split(/\s+/)[0]; };

  const slides = Array.from(document.querySelectorAll('.slide'));
  const kinds = slides.map(layoutOf);

  slides.forEach((slide, idx) => {
    const sr = slide.getBoundingClientRect();
    const issues = [];
    const add = (level, msg) => issues.push({ level, msg });
    const isCover = slide.classList.contains('cover');
    const els = Array.from(slide.querySelectorAll('*')).filter(visible);

    // 背景
    const bg = parse(getComputedStyle(slide).backgroundColor);
    if (!same(bg, WHITE)) add('ERROR', `背景が真っ白ではない（${getComputedStyle(slide).backgroundColor}）。#FFFFFF にする`);

    // サイズ
    if (Math.round(sr.width) !== W || Math.round(sr.height) !== H) add('ERROR', `スライドが 1920×1080 ではない（${Math.round(sr.width)}×${Math.round(sr.height)}）`);

    els.forEach((el) => {
      const cs = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      // 細い線
      const allowThin = inAny(el, 'table') || el.classList.contains('title') || el.tagName === 'HR';
      ['Top', 'Right', 'Bottom', 'Left'].forEach((side) => {
        const w = parseFloat(cs['border' + side + 'Width']);
        if (cs['border' + side + 'Style'] === 'none' || !w) return;
        if (w < 5.5 && !allowThin) add('ERROR', `細い枠線 ${w}px：${label(el)}。箱・円の枠線は 6〜9px（細い線は表とタイトル下だけ）`);
        if (w > 9.5) add('WARN', `枠線が太すぎる ${w}px：${label(el)}`);
      });
      // 影・グラデーション
      if (cs.boxShadow && cs.boxShadow !== 'none') add('ERROR', `影を使っている：${label(el)}`);
      if (cs.backgroundImage && cs.backgroundImage.includes('gradient')) add('ERROR', `グラデーションを使っている：${label(el)}`);
      // 箇条書き
      if ((el.tagName === 'UL' || el.tagName === 'OL') && cs.listStyleType !== 'none') add('ERROR', `リストの黒丸・番号を使っている：${label(el)}。円番号＋言い切りの一文にする`);
      const dt = directText(el);
      if (dt) {
        if (/^[・●•○◦▪■□✓✔︎\-–—]\s*/.test(dt) || /\n\s*[・●•]/.test(el.innerText)) add('ERROR', `「・」型の箇条書き：${label(el)}`);
        if (emoji.test(dt)) add('ERROR', `絵文字を使っている：${label(el)}`);
        const fs = parseFloat(cs.fontSize);
        const note = inAny(el, '.source, .asof, .footer');
        if (fs < 23.5 && !note) add('ERROR', `小さな文字 ${fs}px：${label(el)}。薄い小さな文字は出典・時点だけ。本文は 24px 以上`);
        const col = parse(cs.color);
        if (!note && col && !same(col, MAIN) && !same(col, WHITE) && !same(col, ACCENT)) add('WARN', `メインカラー以外の文字色（${cs.color}）：${label(el)}。灰色の説明文になっていないか`);
        if (cs.fontStyle === 'italic') add('WARN', `斜体：${label(el)}`);
        if (cs.textDecorationLine && cs.textDecorationLine.includes('underline')) add('WARN', `下線：${label(el)}`);
      }
      // 左右余白
      const bleed = inAny(el, '.cover-band, [data-bleed]') || el.classList.contains('cover-body') || (isCover && el.closest('.cover-body') === null);
      if (!bleed && !isCover) {
        if (r.left - sr.left < SIDE - 1 || sr.right - r.right < SIDE - 1) add('ERROR', `左右余白が 240px 未満：${label(el)}（左 ${Math.round(r.left - sr.left)}px／右 ${Math.round(sr.right - r.right)}px）`);
      }
      // はみ出し（スライドの外）
      if (r.bottom > sr.bottom + 1 || r.right > sr.right + 1 || r.top < sr.top - 1 || r.left < sr.left - 1) add('ERROR', `スライドからはみ出している：${label(el)}`);
      // はみ出し（スクロールが発生）
      if ((el.scrollHeight > el.clientHeight + 2 || el.scrollWidth > el.clientWidth + 2) && cs.overflow !== 'visible' && el.clientHeight > 0) add('ERROR', `中身が箱に収まっていない：${label(el)}`);
    });

    // タイトル
    slide.querySelectorAll('.title, .cover-title').forEach((t) => {
      const s = t.textContent;
      if (/[、。，．！？!?]/.test(s)) add('ERROR', `タイトルに句読点・感嘆符：「${s.trim()}」`);
      if (/(について|の概要|とは)$/.test(s.trim())) add('WARN', `タイトルが結論の一文になっていない：「${s.trim()}」`);
      const next = t.nextElementSibling;
      if (next && !next.classList.contains('content') && !t.classList.contains('cover-title')) {
        const fs = parseFloat(getComputedStyle(next).fontSize);
        if (fs < 32) add('ERROR', `タイトル下に小さな説明文：${label(next)}。サブタイトル・リード文は置かない`);
      }
    });

    // 主役とコンテンツの埋まり具合
    const content = slide.querySelector('.content');
    if (!isCover) {
      if (!content) add('WARN', '.content がない（テンプレートの骨組みで組む）');
      else {
        const cr = content.getBoundingClientRect();
        const inner = Array.from(content.querySelectorAll('*')).filter(visible).filter((e) => { const cs = getComputedStyle(e); return directText(e) || e.tagName === 'IMG' || e.tagName === 'svg' || (parse(cs.backgroundColor) || {}).a > 0 || ['Top', 'Right', 'Bottom', 'Left'].some((d) => parseFloat(cs['border' + d + 'Width']) > 0); });
        if (inner.length) {
          let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
          inner.forEach((e) => { const r = e.getBoundingClientRect(); x0 = Math.min(x0, r.left); y0 = Math.min(y0, r.top); x1 = Math.max(x1, r.right); y1 = Math.max(y1, r.bottom); });
          const ratio = ((x1 - x0) * (y1 - y0)) / (cr.width * cr.height);
          if (ratio < 0.8) add('WARN', `主役がコンテンツ領域の ${Math.round(ratio * 100)}% しか占めていない（目安 80% 以上）。部品か文字を大きくする`);
          if (y1 > cr.bottom + 2) add('ERROR', `コンテンツがフッター側にはみ出している（${Math.round(y1 - cr.bottom)}px）`);
        }
        const shapes = inner.filter((e) => e.tagName === 'IMG' || e.tagName === 'svg' || e.tagName === 'TABLE' || inAny(e, 'table') || e.classList.contains('big-value') || (parse(getComputedStyle(e).backgroundColor) || {}).a > 0 || parseFloat(getComputedStyle(e).borderTopWidth) > 5);
        if (!shapes.length) add('WARN', '主役（図・大きな数字・イラスト）がない文字だけのページ');
      }
    }

    // 同じ幅のカードが3つ以上横に並ぶ
    slide.querySelectorAll('*').forEach((p) => {
      const kids = Array.from(p.children).filter(visible).filter((e) => { const cs = getComputedStyle(e); return parseFloat(cs.borderTopWidth) > 0 || (parse(cs.backgroundColor) || {}).a > 0; });
      if (kids.length < 3 || p.classList.contains('flow') || p.tagName === 'TR' || p.classList.contains('pyramid')) return;
      const rs = kids.map((k) => k.getBoundingClientRect());
      const sameTop = rs.every((r) => Math.abs(r.top - rs[0].top) < 2);
      const sameW = rs.every((r) => Math.abs(r.width - rs[0].width) < 3);
      if (sameTop && sameW && rs[0].width > 200) add('WARN', `同じ幅の箱が ${kids.length} 個横に並んでいる：${label(p)}。flow・points・hero-split などに置き換える`);
    });

    // 空き枠・ダミー画像
    slide.querySelectorAll('img').forEach((img) => { if (!img.complete || img.naturalWidth === 0) add('ERROR', `画像が読み込めない（空き枠）：${img.getAttribute('src')}`); });
    if (/ここに(画像|イラスト|写真)|placeholder|lorem ipsum/i.test(slide.innerText)) add('ERROR', '「ここに画像」などのダミーが残っている');

    // 空欄（単位や前後の語も含めて報告する）
    const seenPh = new Set();
    slide.querySelectorAll('.ph').forEach((ph) => {
      const ctx = ph.closest('.big-figure, td, th, .point-text, .point-sub, .source, .cell-text, .step-text, .tl-text, .big-claim, .closing-box, p, li') || ph.parentElement;
      const t = ctx.textContent.replace(/\s+/g, ' ').trim().slice(0, 40);
      if (!seenPh.has(t)) { seenPh.add(t); add('INFO', `空欄 「${t}」`); }
    });
    const rawPh = (slide.innerText.match(/\[00\]/g) || []).length;
    if (rawPh > slide.querySelectorAll('.ph').length) add('WARN', '`.ph` で囲んでいない [00] がある（<span class="ph">[00]</span> にする）');

    // 改行の点検：泣き別れ（最終行が2文字以下）と細切れ（1行が短すぎる）
    const textLeaves = Array.from(slide.querySelectorAll('*')).filter(visible).filter((e) => directText(e).length > 0 && !inAny(e, '.footer'));
    textLeaves.forEach((el) => {
      const lines = []; let lastTop = null;
      const walkT = (node) => node.childNodes.forEach((n) => {
        if (n.nodeType === 3) { const t = n.textContent; for (let i = 0; i < t.length; i++) { if (/\s/.test(t[i])) continue; const rg = document.createRange(); rg.setStart(n, i); rg.setEnd(n, i + 1); const rr = rg.getClientRects()[0]; if (!rr || !rr.width) continue; if (lastTop === null || rr.top > lastTop + rr.height * 0.5) { lines.push(''); lastTop = rr.top; } lines[lines.length - 1] += t[i]; } }
        else if (n.nodeType === 1 && ['inline', 'inline-block'].includes(getComputedStyle(n).display)) walkT(n);
      });
      walkT(el);
      if (lines.length >= 2 && lines[lines.length - 1].length <= 2) add('WARN', `最終行が「${lines[lines.length - 1]}」だけの泣き別れ：${label(el)}`);
      lines.slice(0, -1).forEach((l, i) => { if (i > 0 && l.length <= 2) add('WARN', `途中の行が「${l}」だけの不自然な改行：${label(el)}`); });
      const fsz = parseFloat(getComputedStyle(el).fontSize);
      const maxLen = Math.max(...lines.map((l) => l.length));
      if (lines.length >= 3 && maxLen <= 7 && fsz < 120) add('WARN', `1行が${maxLen}文字以下で${lines.length}行に細切れ：${label(el)}。文を短くするか、箱を広げるか、型を変える`);
    });

    results.push({ slide: idx + 1, kind: kinds[idx], issues });
  });

  // 同じ型が3枚続く
  for (let i = 2; i < kinds.length; i++) {
    if (kinds[i] !== 'cover' && kinds[i] === kinds[i - 1] && kinds[i] === kinds[i - 2]) results[i].issues.push({ level: 'WARN', msg: `同じ型（${kinds[i]}）が3枚続いている` });
  }

  // 重複を除く
  results.forEach((r) => { const seen = new Set(); r.issues = r.issues.filter((i) => { const k = i.level + i.msg; if (seen.has(k)) return false; seen.add(k); return true; }); });
  return results;
}

// PPTX 用のレイアウト情報
function extractInPage() {
  const parse = (c) => { if (!c) return null; let m = c.match(/rgba?\(([^)]+)\)/); if (m) { const p = m[1].split(/[,\s/]+/).filter(Boolean).map(Number); return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 }; } m = c.match(/color\(srgb\s+([^)]+)\)/); if (m) { const p = m[1].split(/[\s/]+/).filter(Boolean).map(Number); return { r: p[0] * 255, g: p[1] * 255, b: p[2] * 255, a: p.length > 3 ? p[3] : 1 }; } return null; };
  const hex = (c) => { if (!c) return null; const k = (v) => Math.round(v * c.a + 255 * (1 - c.a)).toString(16).padStart(2, '0'); return (k(c.r) + k(c.g) + k(c.b)).toUpperCase(); }; // 白背景で合成
  const visible = (el) => { const cs = getComputedStyle(el); if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity === 0) return false; const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
  const rootCS = getComputedStyle(document.documentElement);
  const fontLatin = (rootCS.getPropertyValue('--font-latin') || 'Montserrat').replace(/["']/g, '').trim();
  const fontJa = (rootCS.getPropertyValue('--font-ja') || 'Noto Sans JP').replace(/["']/g, '').trim();
  const INLINE = new Set(['inline', 'inline-block', 'contents']);

  const slides = Array.from(document.querySelectorAll('.slide'));
  return {
    width: 1920, height: 1080, fontLatin, fontJa,
    slides: slides.map((slide) => {
      const sr = slide.getBoundingClientRect();
      const X = (v) => v - sr.left, Y = (v) => v - sr.top;
      const items = [];
      const all = [slide, ...slide.querySelectorAll('*')].filter(visible);

      const done = new Set();
      const shapeFor = (el) => {
        const cs = getComputedStyle(el);
        const r = el.getBoundingClientRect();
        const box = { x: X(r.left), y: Y(r.top), w: r.width, h: r.height };
        const bgc = parse(cs.backgroundColor);
        const fill = bgc && bgc.a > 0 ? hex(bgc) : null;
        const sides = ['Top', 'Right', 'Bottom', 'Left'].map((s) => ({ s, w: cs['border' + s + 'Style'] === 'none' ? 0 : parseFloat(cs['border' + s + 'Width']) || 0, c: hex(parse(cs['border' + s + 'Color'])) }));
        const uniform = sides.every((d) => d.w === sides[0].w && d.c === sides[0].c) && sides[0].w > 0;
        const anyBorder = sides.some((d) => d.w > 0);
        if (fill || anyBorder) {
          let geom = 'rect', adj = null;
          const rad = parseFloat(cs.borderTopLeftRadius) || 0;
          const clip = cs.clipPath && cs.clipPath !== 'none' ? cs.clipPath : null;
          if (clip) {
            const w1 = cs.getPropertyValue('--w1').trim();
            if (el.classList.contains('arrow-r')) geom = 'rightArrow';
            else if (el.classList.contains('arrow-d')) geom = 'downArrow';
            else if (w1) {
              const w0p = parseFloat(cs.getPropertyValue('--w0')) || 0, w1p = parseFloat(w1);
              const bw = box.w * w1p / 100, tw = box.w * w0p / 100;
              box.x = box.x + (box.w - bw) / 2; box.w = bw;
              if (tw < 1) geom = 'triangle';
              else { geom = 'trapezoid'; const inset = (bw - tw) / 2; adj = Math.round(inset / Math.min(bw, box.h) * 100000); }
            }
          } else if (rad >= Math.min(r.width, r.height) / 2 - 1) geom = 'ellipse';
          else if (rad > 0) { geom = 'roundRect'; adj = Math.round(rad / Math.min(r.width, r.height) * 100000); }
          if (uniform) {
            const bw = sides[0].w;
            items.push({ type: 'shape', geom, adj, fill, line: { w: bw, c: sides[0].c }, x: box.x + bw / 2, y: box.y + bw / 2, w: box.w - bw, h: box.h - bw });
          } else {
            if (fill) items.push({ type: 'shape', geom, adj, fill, line: null, ...box });
            sides.forEach((d) => {
              if (!d.w) return;
              const L = { type: 'shape', geom: 'rect', fill: d.c, line: null };
              if (d.s === 'Top') items.push({ ...L, x: box.x, y: box.y, w: box.w, h: d.w });
              if (d.s === 'Bottom') items.push({ ...L, x: box.x, y: box.y + box.h - d.w, w: box.w, h: d.w });
              if (d.s === 'Left') items.push({ ...L, x: box.x, y: box.y, w: d.w, h: box.h });
              if (d.s === 'Right') items.push({ ...L, x: box.x + box.w - d.w, y: box.y, w: d.w, h: box.h });
            });
          }
        }
      };

      all.forEach((el) => {
        const cs = getComputedStyle(el);
        const r = el.getBoundingClientRect();
        const box = { x: X(r.left), y: Y(r.top), w: r.width, h: r.height };

        // 画像
        if (el.tagName === 'IMG' && el.naturalWidth) {
          let { x, y, w, h } = box;
          if (cs.objectFit === 'contain') { const s = Math.min(w / el.naturalWidth, h / el.naturalHeight); const nw = el.naturalWidth * s, nh = el.naturalHeight * s; x += (w - nw) / 2; y += (h - nh) / 2; w = nw; h = nh; }
          items.push({ type: 'image', src: el.currentSrc || el.src, x, y, w, h });
          return;
        }

        // 図形
        if (el !== slide && !done.has(el)) shapeFor(el);

        // 文字：直下にテキストを持つブロック要素を1つのテキストボックスにする
        if (INLINE.has(cs.display) && el.parentElement && el !== slide) {
          // インライン要素は親のブロックで拾う（ただし親が直下テキストを持たない場合は自分で拾う）
          const pcs = getComputedStyle(el.parentElement);
          const parentHasText = Array.from(el.parentElement.childNodes).some((n) => n.nodeType === 3 && n.textContent.trim());
          if (parentHasText || INLINE.has(pcs.display)) return;
        }
        const hasDirect = Array.from(el.childNodes).some((n) => n.nodeType === 3 && n.textContent.trim());
        if (!hasDirect) return;

        const chars = [];
        const walk = (node) => {
          node.childNodes.forEach((n) => {
            if (n.nodeType === 3) {
              const t = n.textContent;
              const pcs = getComputedStyle(n.parentElement);
              const style = { color: hex(parse(pcs.color)), bold: (parseInt(pcs.fontWeight) || 400) >= 600, size: parseFloat(pcs.fontSize), spacing: parseFloat(pcs.letterSpacing) || 0 };
              let i = 0;
              for (const ch of t) {
                const len = ch.length;
                const rg = document.createRange(); rg.setStart(n, i); rg.setEnd(n, i + len); i += len;
                const rr = rg.getClientRects()[0];
                if (!rr || rr.width === 0) continue;
                chars.push({ ch: /\s/.test(ch) ? ' ' : ch, r: rr, style });
              }
            } else if (n.nodeType === 1) {
              const ncs = getComputedStyle(n);
              if (ncs.display === 'none') return;
              if (INLINE.has(ncs.display) || n.tagName === 'BR') { if (!done.has(n)) { shapeFor(n); done.add(n); } walk(n); }
            }
          });
        };
        walk(el);
        if (!chars.length) return;

        // 行に分ける（ブラウザでの改行位置をそのまま保つ）
        const lines = [];
        let cur = null;
        chars.forEach((c) => {
          if (!cur || c.r.top > cur.top + c.r.height * 0.5) { cur = { top: c.r.top, bottom: c.r.bottom, left: c.r.left, right: c.r.right, chars: [] }; lines.push(cur); }
          cur.chars.push(c); cur.left = Math.min(cur.left, c.r.left); cur.right = Math.max(cur.right, c.r.right); cur.bottom = Math.max(cur.bottom, c.r.bottom);
        });
        lines.forEach((l) => { while (l.chars.length && l.chars[l.chars.length - 1].ch === ' ') l.chars.pop(); while (l.chars.length && l.chars[0].ch === ' ') l.chars.shift(); });

        const paras = lines.filter((l) => l.chars.length).map((l) => {
          const runs = [];
          l.chars.forEach((c) => { const last = runs[runs.length - 1]; const k = JSON.stringify(c.style); if (last && last.k === k) last.text += c.ch; else runs.push({ k, text: c.ch, ...c.style }); });
          runs.forEach((r) => delete r.k);
          return runs;
        });
        if (!paras.length) return;

        let ta = cs.textAlign;
        if (ta === 'start' || ta === 'left' || ta === '-webkit-left') ta = 'left';
        if (ta === 'end' || ta === '-webkit-right') ta = 'right';
        if (ta === '-webkit-center') ta = 'center';
        if ((cs.display === 'flex' || cs.display === 'inline-flex') && cs.justifyContent === 'center' && cs.flexDirection.startsWith('row')) ta = 'center';
        if ((cs.display === 'flex' || cs.display === 'inline-flex') && cs.alignItems === 'center' && cs.flexDirection.startsWith('column')) ta = 'center';

        const fsz = parseFloat(cs.fontSize);
        const lh = cs.lineHeight === 'normal' ? fsz * 1.2 : parseFloat(cs.lineHeight);
        const x0 = Math.min(...lines.map((l) => l.left)), x1 = Math.max(...lines.map((l) => l.right));
        const glyphH = lines[0].bottom - lines[0].top;
        const y0 = lines[0].top - (lh - glyphH) / 2;
        items.push({ type: 'text', align: ta, lineHeight: lh, paras, x: X(x0), y: Y(y0), w: x1 - x0, h: lh * paras.length });
      });

      return { items };
    }),
  };
}

/* ---------------- 実行 ---------------- */
(async () => {
  const args = parseArgs(process.argv.slice(2));
  const file = path.resolve(args.file);
  if (!fs.existsSync(file)) { console.error(`ファイルがありません: ${file}`); process.exit(2); }
  const outDir = path.resolve(args.out || path.join(path.dirname(file), 'check'));
  const { chromium } = loadPlaywright();
  let browser;
  try { browser = await chromium.launch(); }
  catch (e) { browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--no-sandbox'] }); }
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  await page.goto('file://' + file, { waitUntil: 'networkidle' }).catch(() => page.goto('file://' + file, { waitUntil: 'load' }));
  await page.evaluate(() => { document.documentElement.classList.add('capture'); document.documentElement.style.setProperty('--z', '1'); });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(300);

  // 書体の読み込み確認
  const fontInfo = await page.evaluate(() => {
    const cs = getComputedStyle(document.documentElement);
    const fams = [cs.getPropertyValue('--font-latin'), cs.getPropertyValue('--font-ja')].map((s) => s.replace(/["']/g, '').trim()).filter(Boolean);
    return fams.map((f) => ({ family: f, ok: Array.from(document.fonts).some((ff) => ff.family.replace(/["']/g, '') === f && ff.status === 'loaded') }));
  });

  const results = await page.evaluate(lintInPage);
  let errors = 0, warns = 0;
  const placeholders = [];
  console.log(`\nnatural-slides check: ${path.basename(file)}（${results.length}枚）\n`);
  fontInfo.forEach((f) => { if (!f.ok) { console.log(`  WARN  書体「${f.family}」が読み込めていない（ネットワーク不可？）。PNG/PDF は代替書体で描かれる`); warns++; } });
  results.forEach((r) => {
    const head = `[${String(r.slide).padStart(2, '0')}] ${r.kind}`;
    const shown = r.issues.filter((i) => i.level !== 'INFO');
    r.issues.filter((i) => i.level === 'INFO').forEach((i) => placeholders.push(`${r.slide}枚目: ${i.msg.replace('空欄 ', '')}`));
    if (!shown.length) { console.log(`${head}  OK`); return; }
    console.log(head);
    shown.forEach((i) => { console.log(`  ${i.level.padEnd(5)} ${i.msg}`); if (i.level === 'ERROR') errors++; else warns++; });
  });
  if (placeholders.length) { console.log('\n空欄（ユーザーに埋めてもらう場所）:'); placeholders.forEach((p) => console.log('  ' + p)); }
  console.log(`\nERROR ${errors} / WARN ${warns}`);

  if (args.png) {
    fs.mkdirSync(outDir, { recursive: true });
    const handles = await page.$$('.slide');
    for (let i = 0; i < handles.length; i++) await handles[i].screenshot({ path: path.join(outDir, `slide-${String(i + 1).padStart(2, '0')}.png`) });
    console.log(`PNG: ${outDir}/slide-XX.png`);
  }
  if (args.layout) {
    const layout = await page.evaluate(extractInPage);
    layout.base = path.dirname(file);
    fs.writeFileSync(path.resolve(args.layout), JSON.stringify(layout, null, 1));
    console.log(`layout: ${path.resolve(args.layout)}`);
  }
  if (args.pdf) {
    await page.emulateMedia({ media: 'print' });
    await page.pdf({ path: path.resolve(args.pdf), width: '1920px', height: '1080px', printBackground: true, preferCSSPageSize: true });
    console.log(`PDF: ${path.resolve(args.pdf)}`);
  }
  await browser.close();
  process.exit(errors ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });

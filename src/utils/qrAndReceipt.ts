import QRCode from 'qrcode';
import jsQR from 'jsqr';
import { type BetRow } from '../domain/types';
import { MoneyFormatter, TimeFormatter } from '../domain/businessLogic';

export async function generateQrDataUrl(content: string, size = 320): Promise<string | null> {
  try {
    return await QRCode.toDataURL(content, {
      width: size,
      margin: 2,
      color: { dark: '#0B1018', light: '#FFFFFF' },
    });
  } catch {
    return null;
  }
}

export async function decodeQrFromFile(file: File): Promise<string | null> {
  return new Promise((resolve) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        const maxDim = 900;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(url);
          resolve(null);
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const code = jsQR(imageData.data, imageData.width, imageData.height);
        URL.revokeObjectURL(url);
        resolve(code?.data ?? null);
      } catch {
        URL.revokeObjectURL(url);
        resolve(null);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(null);
    };
    img.src = url;
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  fill?: string,
  stroke?: string,
  lineWidth = 2
) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
}

export async function renderReceiptCanvasBlob(bet: BetRow): Promise<Blob | null> {
  const ticketId = bet.betCode || bet.id.slice(0, 8);
  const verifyCode = bet.verificationCode || `${bet.countryPrefix}${ticketId}`;
  const qrUrl = await generateQrDataUrl(`WINPARI:VERIFY:${verifyCode}`, 220);

  const width = 840;
  const rowH = 92;
  const height = 700 + bet.legs.length * rowH + (qrUrl ? 210 : 60);

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#0B1018';
  ctx.fillRect(0, 0, width, height);

  const borderCol = bet.status === 'won' ? '#18B768' : '#2A3648';
  drawRoundedRect(ctx, 28, 28, width - 56, height - 56, 28, '#141D29', borderCol, 3);
  drawRoundedRect(ctx, 28, 28, width - 56, 126, 28, '#1A2434');

  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 42px Outfit, sans-serif';
  ctx.fillText('WINPARI', 64, 92);

  ctx.fillStyle = bet.status === 'won' ? '#18B768' : '#F5B400';
  ctx.font = 'bold 22px Outfit, sans-serif';
  ctx.fillText(bet.status === 'won' ? 'OFFICIAL WINNING SLIP' : 'OFFICIAL SPORTSBOOK SLIP', 64, 128);

  const badgeCol =
    bet.status === 'won' || bet.status === 'cashed_out'
      ? '#18B768'
      : bet.status === 'lost'
        ? '#E04545'
        : '#F5B400';
  drawRoundedRect(ctx, width - 250, 58, 190, 52, 14, badgeCol);
  ctx.fillStyle = '#0B1018';
  ctx.font = 'bold 22px Outfit, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(bet.status.toUpperCase(), width - 155, 92);
  ctx.textAlign = 'left';

  let y = 204;
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 26px Outfit, sans-serif';
  ctx.fillText(`Ticket ID: #${ticketId}`, 64, y);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#CBD5E1';
  ctx.font = '22px Outfit, sans-serif';
  ctx.fillText(`Winner: ${bet.holderLabel}`, width - 64, y);
  ctx.textAlign = 'left';

  y += 38;
  ctx.fillStyle = '#F5B400';
  ctx.font = 'bold 26px Outfit, sans-serif';
  ctx.fillText(`Verify Code: ${verifyCode}`, 64, y);

  y += 34;
  ctx.fillStyle = '#9BA8BC';
  ctx.font = '21px Outfit, sans-serif';
  ctx.fillText(`Placed: ${TimeFormatter.ticketTime(bet.placedAt)}`, 64, y);

  y += 28;
  ctx.strokeStyle = '#2A3648';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(64, y);
  ctx.lineTo(width - 64, y);
  ctx.stroke();
  y += 40;

  for (const leg of bet.legs) {
    const prefix = leg.result === 'won' ? '✓ ' : '• ';
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 25px Outfit, sans-serif';
    ctx.fillText(`${prefix}${leg.matchLabel.slice(0, 38)}`, 64, y);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#F5B400';
    ctx.fillText(`@${leg.price.toFixed(2)}`, width - 64, y);
    ctx.textAlign = 'left';

    ctx.fillStyle = '#9BA8BC';
    ctx.font = '21px Outfit, sans-serif';
    ctx.fillText(`${leg.marketName}: ${leg.selectionLabel}`, 64, y + 32);

    ctx.textAlign = 'right';
    ctx.font = 'bold 21px Outfit, sans-serif';
    ctx.fillStyle = leg.result === 'won' ? '#18B768' : leg.result === 'lost' ? '#E04545' : '#9BA8BC';
    ctx.fillText(leg.result.toUpperCase(), width - 64, y + 32);
    ctx.textAlign = 'left';

    y += rowH;
  }

  y += 12;
  drawRoundedRect(ctx, 56, y, width - 112, 230, 18, '#0F1621');
  let sy = y + 46;
  const drawSumRow = (label: string, val: string, color = '#FFFFFF') => {
    ctx.fillStyle = '#E6ECF4';
    ctx.font = '24px Outfit, sans-serif';
    ctx.fillText(label, 84, sy);
    ctx.textAlign = 'right';
    ctx.fillStyle = color;
    ctx.font = 'bold 26px Outfit, sans-serif';
    ctx.fillText(val, width - 84, sy);
    ctx.textAlign = 'left';
    sy += 42;
  };

  const cur = bet.currency || 'USD';
  drawSumRow('Total Odds', bet.totalOdds.toFixed(2), '#F5B400');
  drawSumRow(bet.freeBetAmount > 0 ? 'Free Bet Stake' : 'Total Stake', `${cur} ${MoneyFormatter.tsh(bet.stake)}`);
  drawSumRow('Win Bonus', `${cur} ${MoneyFormatter.tsh(bet.winBonus)}`);
  const finalLabel = bet.status === 'won' || bet.status === 'cashed_out' ? 'Total Payout' : 'Potential Payout';
  const finalVal = bet.status === 'won' || bet.status === 'cashed_out' ? bet.payout : bet.finalPayout;
  drawSumRow(finalLabel, `${cur} ${MoneyFormatter.tsh(finalVal)}`, '#18B768');

  y = y + 262;
  if (qrUrl) {
    await new Promise<void>((res) => {
      const qImg = new Image();
      qImg.onload = () => {
        const qrSize = 150;
        const qrLeft = (width - qrSize) / 2;
        drawRoundedRect(ctx, qrLeft - 12, y - 12, qrSize + 24, qrSize + 24, 14, '#FFFFFF');
        ctx.drawImage(qImg, qrLeft, y, qrSize, qrSize);
        y += qrSize + 34;
        res();
      };
      qImg.onerror = () => res();
      qImg.src = qrUrl;
    });
  }

  ctx.textAlign = 'center';
  ctx.fillStyle = '#CBD5E1';
  ctx.font = '21px Outfit, sans-serif';
  ctx.fillText(`Verify Code: ${verifyCode}`, width / 2, y);

  return new Promise((resolve) => canvas.toBlob((blob) => resolve(blob), 'image/png'));
}

export async function downloadReceiptPng(bet: BetRow): Promise<boolean> {
  const blob = await renderReceiptCanvasBlob(bet);
  if (!blob) return false;
  const ticketId = bet.betCode || bet.id.slice(0, 8);
  const verifyCode = bet.verificationCode || `${bet.countryPrefix}${ticketId}`;
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `winpari_slip_${verifyCode}_${Date.now()}.png`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  return true;
}

export async function shareBetReceipt(bet: BetRow): Promise<'shared' | 'copied' | 'failed'> {
  const ticketId = bet.betCode || bet.id.slice(0, 8);
  const verifyCode = bet.verificationCode || `${bet.countryPrefix}${ticketId}`;
  const cur = bet.currency || 'USD';
  const msg =
    bet.status === 'won'
      ? `Nimeshinda ${cur} ${MoneyFormatter.tsh(bet.payout)} kwenye WinPari! Ticket #${ticketId} · Verify Code: ${verifyCode}`
      : `WinPari Tiketi #${ticketId} · Verify Code: ${verifyCode}`;

  const blob = await renderReceiptCanvasBlob(bet);
  if (navigator.share) {
    try {
      if (blob) {
        const file = new File([blob], `winpari_${verifyCode}.png`, { type: 'image/png' });
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          await navigator.share({ title: 'WinPari Receipt', text: msg, files: [file] });
          return 'shared';
        }
      }
      await navigator.share({ title: 'WinPari Receipt', text: msg });
      return 'shared';
    } catch {
      // user cancelled or file share unsupported; fallback to text copy
    }
  }
  try {
    await navigator.clipboard.writeText(msg);
    return 'copied';
  } catch {
    return 'failed';
  }
}

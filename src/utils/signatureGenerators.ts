export function generateTypedStampDataUrl(
  name: string,
  style: 'cursive' | 'serif' | 'mono' | 'formal',
  stampBadge: 'NONE' | 'VERIFIED' | 'APPROVED' | 'CONFIDENTIAL' | 'PAID',
  includeTimestamp: boolean
): string {
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 230;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  if (stampBadge !== 'NONE') {
    const colorMap: Record<string, { bg: string; border: string; text: string }> = {
      VERIFIED: { bg: '#F0FDF4', border: '#0F766E', text: '#0F766E' },
      APPROVED: { bg: '#EFF6FF', border: '#1D4ED8', text: '#1D4ED8' },
      CONFIDENTIAL: { bg: '#FEF2F2', border: '#B91C1C', text: '#B91C1C' },
      PAID: { bg: '#F8FAFC', border: '#0F4C5C', text: '#0F4C5C' },
    };
    const palette = colorMap[stampBadge];
    ctx.fillStyle = palette.bg;
    ctx.strokeStyle = palette.border;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(8, 8, canvas.width - 16, canvas.height - 16, 16);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = palette.text;
    ctx.font = 'bold 24px "JetBrains Mono", monospace';
    ctx.fillText(stampBadge, 30, 48);
  }

  const fontMap: Record<string, string> = {
    cursive: '700 66px "Caveat", cursive',
    serif: 'italic 600 50px "Playfair Display", Georgia, serif',
    mono: '600 40px "JetBrains Mono", monospace',
    formal: '700 46px "Plus Jakarta Sans", sans-serif',
  };

  ctx.fillStyle = '#0F172A';
  ctx.font = fontMap[style];
  ctx.fillText(name || 'Authorized Signatory', 30, 128);

  if (includeTimestamp) {
    const now = new Date();
    const formatted = now.toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
    ctx.fillStyle = '#475569';
    ctx.font = '500 21px "JetBrains Mono", monospace';
    ctx.fillText(`Signed locally · ${formatted}`, 30, 192);
  }

  return canvas.toDataURL('image/png');
}

export function generateSampleSealPngDataUrl(orgName = 'VAJRAPDF VERIFIED SEAL'): string {
  const canvas = document.createElement('canvas');
  canvas.width = 360;
  canvas.height = 360;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  ctx.clearRect(0, 0, 360, 360);
  ctx.strokeStyle = '#1D4ED8';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(180, 180, 152, 0, Math.PI * 2);
  ctx.stroke();

  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(180, 180, 134, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#1D4ED8';
  ctx.textAlign = 'center';
  ctx.font = 'bold 20px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(orgName.slice(0, 22), 180, 156);

  ctx.font = 'bold 26px "JetBrains Mono", monospace';
  ctx.fillText('AUTHORIZED', 180, 194);

  ctx.font = '600 16px "JetBrains Mono", monospace';
  ctx.fillText('OFFLINE SEAL · 2026', 180, 226);

  return canvas.toDataURL('image/png');
}

export function generatePkcs12BlockDataUrl(meta: {
  cn: string;
  issuer: string;
  serial: string;
  reason: string;
  location: string;
  timestamp: string;
}): string {
  const canvas = document.createElement('canvas');
  canvas.width = 760;
  canvas.height = 250;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  ctx.fillStyle = '#F0FDF4';
  ctx.strokeStyle = '#0F766E';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.roundRect(6, 6, 748, 238, 16);
  ctx.fill();
  ctx.stroke();

  // Checkmark emblem on left
  ctx.fillStyle = '#0F766E';
  ctx.beginPath();
  ctx.arc(60, 62, 24, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(49, 62);
  ctx.lineTo(57, 70);
  ctx.lineTo(72, 54);
  ctx.stroke();

  ctx.fillStyle = '#0F4C5C';
  ctx.font = 'bold 28px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('DIGITALLY SIGNED · PKCS#12 X.509', 102, 72);

  ctx.fillStyle = '#0F172A';
  ctx.font = '600 22px "JetBrains Mono", monospace';
  ctx.fillText(`Signer   : ${meta.cn}`, 32, 122);
  ctx.fillStyle = '#334155';
  ctx.font = '500 20px "JetBrains Mono", monospace';
  ctx.fillText(`Issuer   : ${meta.issuer}`, 32, 154);
  ctx.fillText(`Reason   : ${meta.reason} (${meta.location})`, 32, 186);
  ctx.fillText(`Date/SN  : ${meta.timestamp} · #${meta.serial.slice(0, 10)}`, 32, 218);

  return canvas.toDataURL('image/png');
}

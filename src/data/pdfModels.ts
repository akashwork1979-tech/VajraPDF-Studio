export type ReadingColorMode = 'NORMAL' | 'NIGHT' | 'SEPIA';
export type ScrollAxisMode = 'VERTICAL' | 'HORIZONTAL';
export type FitMode = 'FIT_WIDTH' | 'FIT_PAGE';
export type PhoneTab = 'home' | 'viewer' | 'sign' | 'tools';

export interface PlacedSignature {
  id: string;
  label: string;
  type: 'DRAW' | 'TYPE_STAMP' | 'IMAGE' | 'PKCS12';
  dataUrl: string;
  pageIndex: number;
  xPercent: number; // 0..80
  yPercent: number; // 0..85
  widthPercent: number; // 18..62
  certMeta?: {
    cn: string;
    issuer: string;
    reason: string;
    location: string;
    timestamp: string;
  };
}

export interface SimulatedPdfPage {
  id: string;
  heading: string;
  subheading?: string;
  paragraphs: string[];
  hindiParagraph?: string;
  tableRows?: { label: string; value: string }[];
  rotation: number; // 0 | 90 | 180 | 270
}

export interface OutlineItem {
  title: string;
  pageIndex: number;
  depth: number;
}

export interface SimulatedPdfDoc {
  id: string;
  name: string;
  sizeBytes: number;
  lastOpened: string;
  pages: SimulatedPdfPage[];
  outline: OutlineItem[];
  bookmarks: number[]; // 0-based page indices
  signatures: PlacedSignature[];
  watermarkText?: string;
  watermarkOpacity?: number;
  hasPageNumbers?: boolean;
  isPasswordProtected?: boolean;
  passwordHint?: string;
  isSigned?: boolean;
}

export interface SavedSignatureItem {
  id: string;
  title: string;
  type: 'DRAW' | 'TYPE_STAMP' | 'IMAGE' | 'PKCS12';
  dataUrl: string;
  createdAt: string;
  certMeta?: {
    cn: string;
    issuer: string;
    reason: string;
    location: string;
    timestamp: string;
  };
}

export const INITIAL_PDF_LIBRARY: SimulatedPdfDoc[] = [
  {
    id: 'doc-lease-2026',
    name: 'Commercial_Lease_Agreement_2026.pdf',
    sizeBytes: 1_842_600,
    lastOpened: 'Today, 10:15 AM',
    isSigned: false,
    bookmarks: [0, 3],
    signatures: [],
    hasPageNumbers: true,
    outline: [
      { title: '1. Parties & Premises Overview', pageIndex: 0, depth: 0 },
      { title: '2. Lease Term & Monthly Rent Schedule', pageIndex: 1, depth: 0 },
      { title: '3. Maintenance & Security Deposit', pageIndex: 2, depth: 0 },
      { title: '4. Bilingual Verification & Compliance (हिन्दी)', pageIndex: 3, depth: 0 },
      { title: '5. Execution & Signatory Block', pageIndex: 4, depth: 0 },
    ],
    pages: [
      {
        id: 'lease-p1',
        heading: 'Commercial Lease Agreement',
        subheading: 'Section 1 · Parties & Demised Premises',
        rotation: 0,
        paragraphs: [
          'This Commercial Lease Agreement is executed on December 12, 2026 between Meridian Workspace Holdings Pvt. Ltd. (Lessor) and Northstar Precision Systems LLP (Lessee) for Suite 402, Tech Park Tower B, Bengaluru.',
          'The premises comprise 4,250 square feet of fully fitted office space, inclusive of dedicated server room cooling, four reserved parking bays, and 24-hour biometric corridor access.',
          'All records, annexures, and digital execution copies are archived locally in PDF/A compliant format without third-party cloud custody.',
        ],
        tableRows: [
          { label: 'Premises Area', value: '4,250 sq. ft.' },
          { label: 'Lease Tenure', value: '36 Months (Lock-in: 12 Mo)' },
          { label: 'Effective Date', value: 'January 1, 2027' },
        ],
      },
      {
        id: 'lease-p2',
        heading: 'Rent & Escalation Schedule',
        subheading: 'Section 2 · Financial Consideration',
        rotation: 0,
        paragraphs: [
          'The Lessee agrees to pay a monthly base rent of INR 3,82,500 on or before the fifth calendar day of each month via NEFT or RTGS transfer.',
          'An annual rent escalation of 5.0% shall take effect on each anniversary of the Commencement Date. Common Area Maintenance charges are billed separately on actual metered consumption.',
        ],
        tableRows: [
          { label: 'Year 1 Monthly Rent', value: 'INR 3,82,500' },
          { label: 'Year 2 Monthly Rent (+5%)', value: 'INR 4,01,625' },
          { label: 'Security Deposit (6 Mo)', value: 'INR 22,95,000' },
        ],
      },
      {
        id: 'lease-p3',
        heading: 'Maintenance & Indemnity',
        subheading: 'Section 3 · Operational Covenants',
        rotation: 0,
        paragraphs: [
          'Structural repairs to the exterior facade, elevators, and primary HVAC chillers remain the sole responsibility of the Lessor. Interior glass partitions and IT cabling shall be maintained by the Lessee.',
          'Upon expiry or lawful termination, the refundable security deposit shall be returned within 15 business days after joint handover inspection.',
        ],
      },
      {
        id: 'lease-p4',
        heading: 'Statutory Notice & Bilingual Verification',
        subheading: 'Section 4 · English & Hindi (हिन्दी) Declaration',
        rotation: 0,
        paragraphs: [
          'Both parties confirm that this agreement has been reviewed offline and verified using cryptographic X.509 digital certificates compliant with Section 5 of the Information Technology Act.',
        ],
        hindiParagraph:
          'यह प्रमाणित किया जाता है कि दोनों पक्षों ने इस वाणिज्यिक पट्टा समझौते की सभी शर्तों को ध्यानपूर्वक पढ़ा और समझा है। डिजिटल हस्ताक्षर और समय-मुहर पूरी तरह से ऑफ़लाइन सुरक्षित रूप से सत्यापित हैं।',
      },
      {
        id: 'lease-p5',
        heading: 'Execution & Digital Signatory Block',
        subheading: 'Section 5 · Authorized Signatures',
        rotation: 0,
        paragraphs: [
          'IN WITNESS WHEREOF, the authorized signatories of the Lessor and Lessee have affixed their handwritten or PKCS#12 cryptographic signatures below on the date first written above.',
          'Use the E-Sign Studio tab to draw, stamp, import a PNG seal, or apply a PKCS#12 digital certificate directly onto this signature block.',
        ],
        tableRows: [
          { label: 'For Lessor', value: 'Meridian Workspace Holdings' },
          { label: 'For Lessee', value: 'Northstar Precision Systems' },
        ],
      },
    ],
  },
  {
    id: 'doc-audit-2026',
    name: 'Annual_Audit_Report_FY25-26.pdf',
    sizeBytes: 3_415_200,
    lastOpened: 'Yesterday, 6:40 PM',
    isSigned: true,
    bookmarks: [1],
    signatures: [],
    hasPageNumbers: true,
    outline: [
      { title: 'Executive Financial Highlights', pageIndex: 0, depth: 0 },
      { title: 'Quarterly Revenue & Margin Breakdown', pageIndex: 1, depth: 0 },
      { title: 'Internal Controls & Compliance', pageIndex: 2, depth: 0 },
    ],
    pages: [
      {
        id: 'audit-p1',
        heading: 'Independent Auditor Report',
        subheading: 'Fiscal Year 2025–2026 Summary',
        rotation: 0,
        paragraphs: [
          'We have audited the standalone financial statements of Kaveri Manufacturing Limited, comprising the Balance Sheet as of March 31, 2026, the Statement of Profit and Loss, and Cash Flow Statements.',
          'In our opinion, the financial statements give a true and fair view in conformity with Indian Accounting Standards (Ind AS) and maintain complete offline audit trails.',
        ],
        tableRows: [
          { label: 'Total Operating Revenue', value: 'INR 148.4 Cr' },
          { label: 'EBITDA Margin', value: '22.8%' },
          { label: 'Net Operating Cash Flow', value: 'INR 31.6 Cr' },
        ],
      },
      {
        id: 'audit-p2',
        heading: 'Quarterly Segment Breakdown',
        subheading: 'Revenue Distribution & Cost Efficiency',
        rotation: 0,
        paragraphs: [
          'Precision industrial exports grew 18.4% year-over-year, driven by automated CNC component deliveries across Europe and Southeast Asia.',
          'Raw material inventory turnover improved from 6.1x to 7.4x following local ERP deployment.',
        ],
        tableRows: [
          { label: 'Q1–Q2 Revenue', value: 'INR 69.2 Cr' },
          { label: 'Q3–Q4 Revenue', value: 'INR 79.2 Cr' },
          { label: 'Audit Opinion', value: 'Unmodified (Clean)' },
        ],
      },
      {
        id: 'audit-p3',
        heading: 'Internal Financial Controls',
        subheading: 'Compliance & Sign-Off',
        rotation: 0,
        paragraphs: [
          'All statutory remittances including GST, TDS, and Provident Fund contributions were verified against original bank challans with zero material discrepancies.',
        ],
      },
    ],
  },
  {
    id: 'doc-gst-circular',
    name: 'GST_Compliance_Circular_Hindi_EN.pdf',
    sizeBytes: 942_100,
    lastOpened: 'Dec 10, 2026',
    isSigned: false,
    bookmarks: [],
    signatures: [],
    outline: [
      { title: 'Circular Summary (English)', pageIndex: 0, depth: 0 },
      { title: 'आधिकारिक परिपत्र (हिन्दी अनुवाद)', pageIndex: 1, depth: 0 },
    ],
    pages: [
      {
        id: 'gst-p1',
        heading: 'Digital Invoice & E-Sign Circular',
        subheading: 'Reference No. CBIC/2026/114 · Offline Verification Rules',
        rotation: 0,
        paragraphs: [
          'Taxpayers issuing electronic invoices and credit notes may authenticate PDF copies using Class-3 PKCS#12 (.pfx / .p12) digital signature certificates stored locally on authorized hardware.',
          'Offline verification preserves document integrity and guarantees zero third-party server transmission of confidential taxpayer ledgers.',
        ],
      },
      {
        id: 'gst-p2',
        heading: 'आधिकारिक परिपत्र सारांश',
        subheading: 'डिजिटल प्रमाणपत्र एवं ऑफ़लाइन सत्यापन दिशानिर्देश',
        rotation: 0,
        paragraphs: [
          'All regional offices are advised to accept cryptographically signed PDF invoices validated through standard X.509 certificate chains.',
        ],
        hindiParagraph:
          'सभी करदाताओं को सूचित किया जाता है कि डिजिटल हस्ताक्षर प्रमाणपत्र का उपयोग करके ऑफ़लाइन हस्ताक्षरित पीडीएफ चालान पूर्णतः मान्य हैं। ऑडियो रीडर से इस दस्तावेज़ को हिन्दी में सुना जा सकता है।',
      },
    ],
  },
  {
    id: 'doc-arch-spec',
    name: 'Android_Offline_PDF_Architecture.pdf',
    sizeBytes: 1_240_800,
    lastOpened: 'Dec 08, 2026',
    isSigned: false,
    bookmarks: [0],
    signatures: [],
    outline: [
      { title: 'Scoped Storage & SAF Pipeline', pageIndex: 0, depth: 0 },
      { title: 'PdfRenderer & PdfBox Integration', pageIndex: 1, depth: 0 },
    ],
    pages: [
      {
        id: 'arch-p1',
        heading: 'Android 11–15 Storage Architecture',
        subheading: 'Zero-Permission SAF Compliance',
        rotation: 0,
        paragraphs: [
          'VajraPDF Studio uses ActivityResultContracts.OpenDocument and CreateDocument so Android 11 through Android 15 devices never require invasive MANAGE_EXTERNAL_STORAGE declarations.',
          'Persistable read permissions allow instantaneous reopening of recent files stored in the local Room SQLite database.',
        ],
      },
      {
        id: 'arch-p2',
        heading: 'PdfRenderer + PdfBox-Android Engine',
        subheading: 'Hybrid Rendering & Manipulation',
        rotation: 0,
        paragraphs: [
          'Hardware-accelerated page bitmaps are rendered through Android native PdfRenderer with an LRU memory cache, while merging, splitting, AES-256 encryption, and PKCS#12 incremental signing execute via pdfbox-android and BouncyCastle.',
        ],
      },
    ],
  },
];

const STORAGE_KEY_DOCS = 'vajrapdf_sim_docs_v1';
const STORAGE_KEY_SIGS = 'vajrapdf_sim_sigs_v1';

export function loadStoredDocs(): SimulatedPdfDoc[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_DOCS);
    if (!raw) return INITIAL_PDF_LIBRARY;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : INITIAL_PDF_LIBRARY;
  } catch {
    return INITIAL_PDF_LIBRARY;
  }
}

export function saveStoredDocs(docs: SimulatedPdfDoc[]): void {
  try {
    localStorage.setItem(STORAGE_KEY_DOCS, JSON.stringify(docs));
  } catch {
    // Ignore storage quota overflow if large PNGs are uploaded
  }
}

export function loadStoredSignatures(): SavedSignatureItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_SIGS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveStoredSignatures(sigs: SavedSignatureItem[]): void {
  try {
    localStorage.setItem(STORAGE_KEY_SIGS, JSON.stringify(sigs));
  } catch {
    // Ignore storage quota overflow
  }
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function parsePageRange(expr: string, totalPages: number): number[] {
  const result = new Set<number>();
  expr
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    .forEach((part) => {
      if (part.includes('-')) {
        const [aRaw, bRaw] = part.split('-').map((n) => parseInt(n.trim(), 10));
        if (!Number.isNaN(aRaw) && !Number.isNaN(bRaw)) {
          const start = Math.max(1, Math.min(aRaw, totalPages));
          const end = Math.max(1, Math.min(bRaw, totalPages));
          const [lo, hi] = start <= end ? [start, end] : [end, start];
          for (let p = lo; p <= hi; p++) result.add(p - 1);
        }
      } else {
        const single = parseInt(part, 10);
        if (!Number.isNaN(single) && single >= 1 && single <= totalPages) {
          result.add(single - 1);
        }
      }
    });
  return Array.from(result);
}

/**
 * Renders a simulated PDF page (with watermark, rotation, page number & placed signatures)
 * to a crisp downloadable high-res PNG via HTML5 Canvas.
 */
export async function exportSimulatedPageToPng(
  doc: SimulatedPdfDoc,
  pageIndex: number
): Promise<void> {
  const page = doc.pages[pageIndex];
  if (!page) return;

  const canvas = document.createElement('canvas');
  canvas.width = 1240;
  canvas.height = 1754;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Subtle header rule
  ctx.fillStyle = '#0F4C5C';
  ctx.fillRect(90, 96, 1060, 4);

  ctx.fillStyle = '#0F172A';
  ctx.font = 'bold 46px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(page.heading, 90, 174);

  if (page.subheading) {
    ctx.fillStyle = '#475569';
    ctx.font = '500 24px "DM Sans", sans-serif';
    ctx.fillText(page.subheading, 90, 218);
  }

  let cursorY = 290;
  ctx.fillStyle = '#1E293B';
  ctx.font = '26px "DM Sans", sans-serif';

  const drawWrapped = (text: string) => {
    const words = text.split(' ');
    let line = '';
    const maxW = 1060;
    for (const word of words) {
      const test = line ? `${line} ${word}` : word;
      if (ctx.measureText(test).width > maxW && line) {
        ctx.fillText(line, 90, cursorY);
        line = word;
        cursorY += 40;
      } else {
        line = test;
      }
    }
    if (line) {
      ctx.fillText(line, 90, cursorY);
      cursorY += 56;
    }
  };

  page.paragraphs.forEach(drawWrapped);
  if (page.hindiParagraph) {
    cursorY += 12;
    ctx.fillStyle = '#0F4C5C';
    drawWrapped(page.hindiParagraph);
    ctx.fillStyle = '#1E293B';
  }

  if (page.tableRows && page.tableRows.length > 0) {
    cursorY += 20;
    page.tableRows.forEach((row) => {
      ctx.fillStyle = '#F8FAFC';
      ctx.fillRect(90, cursorY - 32, 1060, 56);
      ctx.strokeStyle = '#E2E8F0';
      ctx.strokeRect(90, cursorY - 32, 1060, 56);
      ctx.fillStyle = '#475569';
      ctx.font = '500 22px "DM Sans", sans-serif';
      ctx.fillText(row.label, 114, cursorY + 4);
      ctx.fillStyle = '#0F172A';
      ctx.font = 'bold 22px "JetBrains Mono", monospace';
      ctx.fillText(row.value, 660, cursorY + 4);
      cursorY += 56;
    });
  }

  // Watermark
  if (doc.watermarkText) {
    ctx.save();
    ctx.translate(canvas.width / 2, canvas.height / 2);
    ctx.rotate((-35 * Math.PI) / 180);
    ctx.fillStyle = `rgba(185, 28, 28, ${doc.watermarkOpacity ?? 0.22})`;
    ctx.font = 'bold 110px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(doc.watermarkText, 0, 0);
    ctx.restore();
  }

  // Draw placed signatures on this page
  const pageSigs = doc.signatures.filter((s) => s.pageIndex === pageIndex);
  for (const sig of pageSigs) {
    await new Promise<void>((resolve) => {
      const img = new Image();
      img.onload = () => {
        const drawW = (sig.widthPercent / 100) * canvas.width;
        const aspect = img.height / Math.max(1, img.width);
        const drawH = drawW * aspect;
        const x = (sig.xPercent / 100) * canvas.width;
        const y = (sig.yPercent / 100) * canvas.height;
        ctx.drawImage(img, x, y, drawW, drawH);
        resolve();
      };
      img.onerror = () => resolve();
      img.src = sig.dataUrl;
    });
  }

  if (doc.hasPageNumbers) {
    ctx.fillStyle = '#64748B';
    ctx.font = '20px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`Page ${pageIndex + 1} of ${doc.pages.length}`, canvas.width / 2, canvas.height - 64);
  }

  const dataUrl = canvas.toDataURL('image/png');
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = `${doc.name.replace(/\.pdf$/i, '')}_page_${pageIndex + 1}.png`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

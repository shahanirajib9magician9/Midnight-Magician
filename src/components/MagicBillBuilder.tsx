import React, { useEffect, useMemo, useRef, useState } from 'react';
import { toPng } from 'html-to-image';
import { jsPDF } from 'jspdf';
import QRCode from 'qrcode';
import { GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { collection, deleteDoc, doc, getDocs, limit, query, setDoc, where } from 'firebase/firestore';
import {
  adminAuth,
  adminAuthConfigured,
  auth,
  db,
  handleFirestoreError,
  OperationType,
} from '../firebase';
import {
  compressReceiptImageFile,
  formatBanglaCurrencyNumber,
  formatBanglaSlashDate,
  getContrastForeground,
  getReceiptImageCandidates,
  getTodayIsoDate,
  hexToRgba,
  inlineImageFromCandidates,
  isDarkColor,
  numberToBanglaWords,
  parseAmountNumber,
  toAppAssetUrl,
  toBanglaDigits,
} from '../utils/moneyReceiptUtils';

type BillMainPage = 'builder' | 'saved' | 'sync';
type BillEditorTab = 'info' | 'items' | 'media' | 'theme';
type PaymentStatus = 'পরিশোধিত' | 'আংশিক পরিশোধিত' | 'বকেয়া' | 'উল্লেখ নেই';

interface EventOption {
  id: string;
  label: string;
  checked: boolean;
}

interface BillLineItem {
  id: string;
  description: string;
  amount: string;
}

interface MagicBillFormData {
  mainTitle: string;
  subLine: string;
  billNo: string;
  billDate: string;
  clientName: string;
  clientMobile: string;
  clientAddress: string;
  eventOptions: EventOption[];
  items: BillLineItem[];
  amountInWords: string;
  paymentDetailsText: string;
  paymentStatus: PaymentStatus;
  showQrCode: boolean;
  customQrText: string;
  signerName: string;
  signerTitle: string;
  signerCompany: string;
  signerPhone: string;
  footerText: string;
  logoUrl: string;
  logoOffsetX: number;
  logoOffsetY: number;
  logoZoom: number;
  signatureUrl: string;
  signatureOffsetX: number;
  signatureOffsetY: number;
  signatureZoom: number;
  watermarkUrl: string;
  watermarkOffsetX: number;
  watermarkOffsetY: number;
  watermarkScale: number;
  watermarkOpacity: number;
  pageBgColor: string;
  borderColor: string;
  tableHeaderBg: string;
  tableHeaderText: string;
  footerBg: string;
  footerTextColor: string;
}

interface SavedMagicBill {
  id: string;
  updatedAt: string;
  billNo: string;
  billDate: string;
  clientName: string;
  paymentStatus: PaymentStatus;
  totalAmount: number;
  data: MagicBillFormData;
  syncedToCloud?: boolean;
}

interface BillBrandDefaults {
  mainTitle: string;
  subLine: string;
  paymentDetailsText: string;
  signerName: string;
  signerTitle: string;
  signerCompany: string;
  signerPhone: string;
  footerText: string;
  logoUrl: string;
  logoOffsetX: number;
  logoOffsetY: number;
  logoZoom: number;
  signatureUrl: string;
  signatureOffsetX: number;
  signatureOffsetY: number;
  signatureZoom: number;
  watermarkUrl: string;
  watermarkOffsetX: number;
  watermarkOffsetY: number;
  watermarkScale: number;
  watermarkOpacity: number;
  pageBgColor: string;
  borderColor: string;
  tableHeaderBg: string;
  tableHeaderText: string;
  footerBg: string;
  footerTextColor: string;
}

interface ColorThemePreset {
  id: string;
  name: string;
  subtitle: string;
  pageBgColor: string;
  borderColor: string;
  tableHeaderBg: string;
  tableHeaderText: string;
  footerBg: string;
  footerTextColor: string;
}

const BILL_DRAFT_STORAGE_KEY = 'raj_magic_bill_draft_v2';
const BILL_SAVED_STORAGE_KEY = 'raj_magic_saved_bills_v1';
const BILL_BRAND_DEFAULTS_KEY = 'raj_magic_bill_brand_defaults_v1';
const LEGACY_COMPAT_BILL_KEY = 'raj_khosra_bill_data_v1';

const INVOICE_WIDTH = 760;
const INVOICE_MIN_HEIGHT = 1000;
const MAX_SAVED_BILLS = 5;
const MAX_LINE_ITEMS = 20;

const DEFAULT_PAYMENT_LIST = [
  'বিকাশ (bKash): ০১৯২৩-৮৬৬২৮৩',
  'নগদ (Nagad): ০১৯২৩-৮৬৬২৮৩',
  'ব্যাংক অ্যাকাউন্ট: 139.151.43382 (DBBL)',
].join('\n');

const DEFAULT_EVENT_OPTIONS: EventOption[] = [
  { id: 'magic-show', label: 'ম্যাজিক শো', checked: true },
  { id: 'birthday', label: 'জন্মদিন', checked: false },
  { id: 'wedding', label: 'বিবাহ', checked: false },
  { id: 'halud', label: 'গায়ে হলুদ', checked: false },
  { id: 'corporate', label: 'কর্পোরেট', checked: false },
  { id: 'other', label: 'অন্যান্য', checked: false },
];

const BILL_COLOR_THEMES: ColorThemePreset[] = [
  {
    id: 'midnight-magician',
    name: 'মিডনাইট ম্যাজিশিয়ান',
    subtitle: 'ক্লাসিক নেভি ও সোনালি আভা',
    pageBgColor: '#ffffff',
    borderColor: '#1e3a8a',
    tableHeaderBg: '#1e293b',
    tableHeaderText: '#ffffff',
    footerBg: '#1e3a8a',
    footerTextColor: '#ffffff',
  },
  {
    id: 'midnight-dark-velvet',
    name: 'মিডনাইট ডার্ক ভেলভেট',
    subtitle: 'গাঢ় ডার্ক ও গোল্ডেন বর্ডার',
    pageBgColor: '#0f172a',
    borderColor: '#d4af37',
    tableHeaderBg: '#1e293b',
    tableHeaderText: '#f3d574',
    footerBg: '#1e293b',
    footerTextColor: '#f3d574',
  },
  {
    id: 'emerald-green',
    name: 'এমারেল্ড সবুজ',
    subtitle: 'সতেজ হালকা ও পান্না সবুজ',
    pageBgColor: '#f8fafc',
    borderColor: '#047857',
    tableHeaderBg: '#065f46',
    tableHeaderText: '#ffffff',
    footerBg: '#047857',
    footerTextColor: '#ffffff',
  },
  {
    id: 'royal-maroon',
    name: 'রয়্যাল মেরুন',
    subtitle: 'অভিজাত মেরুন ও ক্রিম',
    pageBgColor: '#fffafb',
    borderColor: '#881337',
    tableHeaderBg: '#881337',
    tableHeaderText: '#ffffff',
    footerBg: '#881337',
    footerTextColor: '#ffffff',
  },
];

function generateNextBillNumber(): string {
  const num = 1000 + Math.floor(Math.random() * 8999);
  return `INV-${toBanglaDigits(num)}`;
}

function loadBrandDefaults(): Partial<BillBrandDefaults> {
  try {
    const raw = localStorage.getItem(BILL_BRAND_DEFAULTS_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Partial<BillBrandDefaults>;
  } catch {
    return {};
  }
}

function createInitialBillData(applySavedBrand = true): MagicBillFormData {
  const brand = applySavedBrand ? loadBrandDefaults() : {};
  return {
    mainTitle: brand.mainTitle ?? 'বিল (Invoice)',
    subLine: brand.subLine ?? '',
    billNo: 'INV-১০৫০',
    billDate: getTodayIsoDate(),
    clientName: '',
    clientMobile: '',
    clientAddress: '',
    eventOptions: DEFAULT_EVENT_OPTIONS.map((o) => ({ ...o })),
    items: [
      {
        id: 'item-1',
        description: 'মিডনাইট ম্যাজিক শো পারফরম্যান্স ও ইভেন্ট এন্টারটেইনমেন্ট',
        amount: '15000',
      },
    ],
    amountInWords: 'পনেরো হাজার টাকা মাত্র',
    paymentDetailsText: brand.paymentDetailsText ?? DEFAULT_PAYMENT_LIST,
    paymentStatus: 'পরিশোধিত',
    showQrCode: true,
    customQrText: '',
    signerName: brand.signerName ?? 'রাজীব শাহানী',
    signerTitle: brand.signerTitle ?? 'প্রফেশনাল ম্যাজিশিয়ান',
    signerCompany: brand.signerCompany ?? 'মিডনাইট ম্যাজিশিয়ান',
    signerPhone: brand.signerPhone ?? '+৮৮০১৯২৩-৮৬৬২৮৩',
    footerText: brand.footerText ?? 'ধন্যবাদ! আপনার অনুষ্ঠানকে স্মরণীয় করে রাখার জন্য আমাদের সাথে থাকার অনুরোধ রইলো।',
    logoUrl: brand.logoUrl ?? toAppAssetUrl('/assets/aistudio/Bill_Logo_831f8727.png'),
    logoOffsetX: brand.logoOffsetX ?? 0,
    logoOffsetY: brand.logoOffsetY ?? 0,
    logoZoom: brand.logoZoom ?? 100,
    signatureUrl: brand.signatureUrl ?? '',
    signatureOffsetX: brand.signatureOffsetX ?? 0,
    signatureOffsetY: brand.signatureOffsetY ?? 0,
    signatureZoom: brand.signatureZoom ?? 100,
    watermarkUrl: brand.watermarkUrl ?? '',
    watermarkOffsetX: brand.watermarkOffsetX ?? 0,
    watermarkOffsetY: brand.watermarkOffsetY ?? 0,
    watermarkScale: brand.watermarkScale ?? 58,
    watermarkOpacity: brand.watermarkOpacity ?? 10,
    pageBgColor: brand.pageBgColor ?? '#ffffff',
    borderColor: brand.borderColor ?? '#1e3a8a',
    tableHeaderBg: brand.tableHeaderBg ?? '#1e293b',
    tableHeaderText: brand.tableHeaderText ?? '#ffffff',
    footerBg: brand.footerBg ?? '#1e3a8a',
    footerTextColor: brand.footerTextColor ?? '#ffffff',
  };
}

function loadDraftBill(): { data: MagicBillFormData; activeRecordId: string | null } {
  const defaults = createInitialBillData(true);
  try {
    const raw = localStorage.getItem(BILL_DRAFT_STORAGE_KEY);
    if (!raw) return { data: defaults, activeRecordId: null };
    const parsed = JSON.parse(raw) as { data?: Partial<MagicBillFormData>; activeRecordId?: string | null };
    if (!parsed || typeof parsed !== 'object') return { data: defaults, activeRecordId: null };
    const merged: MagicBillFormData = {
      ...defaults,
      ...(parsed.data ?? {}),
      eventOptions:
        Array.isArray(parsed.data?.eventOptions) && parsed.data.eventOptions.length > 0
          ? parsed.data.eventOptions
          : defaults.eventOptions,
      items:
        Array.isArray(parsed.data?.items) && parsed.data.items.length > 0
          ? parsed.data.items.slice(0, MAX_LINE_ITEMS)
          : defaults.items,
    };
    return { data: merged, activeRecordId: parsed.activeRecordId ?? null };
  } catch {
    return { data: defaults, activeRecordId: null };
  }
}

function loadSavedBills(): SavedMagicBill[] {
  try {
    const raw = localStorage.getItem(BILL_SAVED_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.slice(0, MAX_SAVED_BILLS);
  } catch {
    return [];
  }
}

function computeTotalAmount(items: BillLineItem[]): number {
  return items.reduce((sum, row) => {
    const num = parseAmountNumber(row.amount);
    return sum + (num ?? 0);
  }, 0);
}

function syncLegacyMoneyReceiptBridge(data: MagicBillFormData, total: number) {
  try {
    const lowerPay = data.paymentDetailsText.toLowerCase();
    const bridge = {
      clientName: data.clientName,
      venue: data.clientAddress,
      clientMobile: data.clientMobile,
      amount: String(total),
      inWords: data.amountInWords,
      eventName: data.eventOptions.filter((e) => e.checked).map((e) => e.label).join(', '),
      itemDescription: data.items.map((i) => i.description).filter(Boolean).join('; '),
      headerLogoUrl: data.logoUrl,
      signatureUrl: data.signatureUrl,
      watermarkUrl: data.watermarkUrl,
      signerName: data.signerName,
      signerPhone: data.signerPhone,
      paymentMethods: {
        bkash: lowerPay.includes('বিকাশ') || lowerPay.includes('bkash'),
        nagad: lowerPay.includes('নগদ') || lowerPay.includes('nagad'),
        rocket: lowerPay.includes('রকেট') || lowerPay.includes('rocket'),
        cash: lowerPay.includes('ক্যাশ') || lowerPay.includes('cash'),
        bank: lowerPay.includes('ব্যাংক') || lowerPay.includes('bank'),
      },
    };
    localStorage.setItem(LEGACY_COMPAT_BILL_KEY, JSON.stringify(bridge));
  } catch {
    // Ignore storage error
  }
}

const InvoiceCheckBox: React.FC<{ checked: boolean; accentColor: string; darkCanvas: boolean }> = ({
  checked,
  accentColor,
  darkCanvas,
}) => (
  <span
    style={{
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      width: '14px',
      height: '14px',
      borderRadius: '3px',
      border: `1.5px solid ${checked ? accentColor : darkCanvas ? 'rgba(226,232,240,0.55)' : '#64748b'}`,
      backgroundColor: checked ? accentColor : 'transparent',
      flexShrink: 0,
    }}
  >
    {checked && (
      <svg width="10" height="10" viewBox="0 0 12 12" fill="none">
        <path
          d="M2.2 6.3L4.9 9L9.8 3.2"
          stroke={getContrastForeground(accentColor)}
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    )}
  </span>
);

interface InvoiceSheetCanvasProps {
  data: MagicBillFormData;
  qrDataUrl: string;
  resolvedLogoSrc: string;
  resolvedSignatureSrc: string;
  resolvedWatermarkSrc: string;
  onImageError?: (slot: 'logo' | 'signature' | 'watermark') => void;
}

const InvoiceSheetCanvas: React.FC<InvoiceSheetCanvasProps> = ({
  data,
  qrDataUrl,
  resolvedLogoSrc,
  resolvedSignatureSrc,
  resolvedWatermarkSrc,
  onImageError,
}) => {
  const darkCanvas = isDarkColor(data.pageBgColor);
  const primaryText = darkCanvas ? '#f8fafc' : '#0f172a';
  const secondaryText = darkCanvas ? '#cbd5e1' : '#334155';
  const cardBg = darkCanvas ? 'rgba(30, 41, 59, 0.72)' : 'rgba(248, 250, 252, 0.88)';
  const stripBg = darkCanvas ? 'rgba(30, 41, 59, 0.85)' : 'rgba(241, 245, 249, 0.85)';
  const cardBorder = darkCanvas ? 'rgba(203, 213, 225, 0.25)' : '#cbd5e1';
  const tableBorder = darkCanvas ? 'rgba(148, 163, 184, 0.45)' : '#64748b';
  const headingBandBg = hexToRgba(data.borderColor, darkCanvas ? 0.28 : 0.12);

  const totalAmount = computeTotalAmount(data.items);
  const formattedTotal = formatBanglaCurrencyNumber(String(totalAmount));
  const formattedDate = formatBanglaSlashDate(data.billDate);
  const formattedBillNo = data.billNo.trim() ? toBanglaDigits(data.billNo.trim()) : '—';

  return (
    <div
      style={{
        width: `${INVOICE_WIDTH}px`,
        minWidth: `${INVOICE_WIDTH}px`,
        minHeight: `${INVOICE_MIN_HEIGHT}px`,
        backgroundColor: data.pageBgColor,
        border: `6px solid ${data.borderColor}`,
        borderRadius: '8px',
        position: 'relative',
        overflow: 'hidden',
        boxSizing: 'border-box',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        fontFamily: "'Aikya', 'Plus Jakarta Sans', 'Hind Siliguri', sans-serif",
        color: primaryText,
      }}
    >
      {/* Centered Background Watermark */}
      {resolvedWatermarkSrc && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            pointerEvents: 'none',
            zIndex: 0,
            padding: '40px',
          }}
        >
          <img
            src={resolvedWatermarkSrc}
            alt="ওয়াটারমার্ক"
            onError={() => onImageError?.('watermark')}
            style={{
              maxWidth: '460px',
              maxHeight: '460px',
              objectFit: 'contain',
              opacity: data.watermarkOpacity / 100,
              transform: `translate(${data.watermarkOffsetX}px, ${data.watermarkOffsetY}px) scale(${
                data.watermarkScale / 100
              })`,
              transformOrigin: 'center center',
            }}
          />
        </div>
      )}

      {/* Main Content Area */}
      <div
        style={{
          position: 'relative',
          zIndex: 1,
          padding: '22px 26px 18px 26px',
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          gap: '14px',
        }}
      >
        {/* Header: Left Main Title + Optional Subline; Right Logo */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '16px',
            paddingBottom: '12px',
            borderBottom: `3.5px solid ${data.borderColor}`,
          }}
        >
          <div style={{ minWidth: 0, flex: 1 }}>
            <div
              style={{
                fontSize: '30px',
                fontWeight: 800,
                lineHeight: 1.2,
                color: darkCanvas ? '#F3D574' : data.borderColor,
              }}
            >
              {data.mainTitle.trim() || 'বিল (Invoice)'}
            </div>
            {data.subLine.trim() !== '' && (
              <div
                style={{
                  fontSize: '14.5px',
                  fontWeight: 600,
                  lineHeight: 1.35,
                  color: secondaryText,
                  marginTop: '4px',
                }}
              >
                {data.subLine}
              </div>
            )}
          </div>

          {resolvedLogoSrc && (
            <div
              style={{
                width: '130px',
                height: '66px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'flex-end',
                flexShrink: 0,
                overflow: 'visible',
              }}
            >
              <img
                src={resolvedLogoSrc}
                alt="প্রতিষ্ঠানের লোগো"
                onError={() => onImageError?.('logo')}
                style={{
                  maxHeight: '62px',
                  maxWidth: '125px',
                  objectFit: 'contain',
                  transform: `translate(${data.logoOffsetX}px, ${data.logoOffsetY}px) scale(${
                    data.logoZoom / 100
                  })`,
                  transformOrigin: 'center center',
                }}
              />
            </div>
          )}
        </div>

        {/* Bill No & Date Strip */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '16px',
            padding: '9px 14px',
            backgroundColor: stripBg,
            border: `1px solid ${cardBorder}`,
            borderRadius: '8px',
            fontSize: '15px',
            fontVariantNumeric: 'tabular-nums',
          }}
        >
          <div>
            <strong style={{ fontWeight: 800, color: primaryText }}>বিল নং: </strong>
            <span style={{ fontWeight: 700, color: primaryText }}>{formattedBillNo}</span>
          </div>
          <div>
            <strong style={{ fontWeight: 800, color: primaryText }}>তারিখ: </strong>
            <span style={{ fontWeight: 700, color: primaryText }}>{formattedDate}</span>
          </div>
        </div>

        {/* Client Information Block + Dashed Divider + Event Type Checkboxes */}
        <div
          style={{
            backgroundColor: cardBg,
            border: `1px solid ${cardBorder}`,
            borderRadius: '8px',
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              textAlign: 'center',
              fontWeight: 800,
              fontSize: '16.5px',
              padding: '7px 14px',
              backgroundColor: headingBandBg,
              color: primaryText,
              borderBottom: `1px solid ${cardBorder}`,
            }}
          >
            ক্লায়েন্ট ইনফরমেশন
          </div>

          <div
            style={{
              padding: '11px 15px',
              fontSize: '14.5px',
              lineHeight: 1.45,
              textAlign: 'left',
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: '8px 18px',
            }}
          >
            <div>
              <strong style={{ fontWeight: 800, color: primaryText }}>নাম: </strong>
              <span style={{ color: secondaryText, fontWeight: 600 }}>
                {data.clientName.trim() || '—'}
              </span>
            </div>
            <div style={{ fontVariantNumeric: 'tabular-nums' }}>
              <strong style={{ fontWeight: 800, color: primaryText }}>মোবাইল: </strong>
              <span style={{ color: secondaryText, fontWeight: 600 }}>
                {data.clientMobile.trim() ? toBanglaDigits(data.clientMobile.trim()) : '—'}
              </span>
            </div>
            <div style={{ gridColumn: '1 / -1' }}>
              <strong style={{ fontWeight: 800, color: primaryText }}>প্রতিষ্ঠানের নাম ও ঠিকানা: </strong>
              <span style={{ color: secondaryText, fontWeight: 600 }}>
                {data.clientAddress.trim() ? toBanglaDigits(data.clientAddress.trim()) : '—'}
              </span>
            </div>
          </div>

          {/* Dashed Divider + Event Types */}
          <div
            style={{
              margin: '0 15px',
              padding: '10px 0 12px 0',
              borderTop: `1.5px dashed ${tableBorder}`,
            }}
          >
            <div
              style={{
                fontSize: '13.5px',
                fontWeight: 800,
                color: primaryText,
                marginBottom: '8px',
              }}
            >
              অনুষ্ঠানের ধরন:
            </div>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
                gap: '8px 14px',
                fontSize: '14px',
              }}
            >
              {data.eventOptions.map((ev) => (
                <div
                  key={ev.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '7px',
                    color: primaryText,
                    fontWeight: ev.checked ? 700 : 500,
                  }}
                >
                  <InvoiceCheckBox
                    checked={ev.checked}
                    accentColor={data.borderColor}
                    darkCanvas={darkCanvas}
                  />
                  <span>{ev.label}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* 3-Column Bill Table */}
        <table
          style={{
            width: '100%',
            borderCollapse: 'collapse',
            fontSize: '14.5px',
            backgroundColor: darkCanvas ? 'rgba(15, 23, 42, 0.65)' : 'rgba(255, 255, 255, 0.85)',
          }}
        >
          <thead>
            <tr
              style={{
                backgroundColor: data.tableHeaderBg,
                color: data.tableHeaderText,
              }}
            >
              <th
                style={{
                  border: `1px solid ${data.tableHeaderBg}`,
                  padding: '9px 8px',
                  textAlign: 'center',
                  fontSize: '16px',
                  fontWeight: 800,
                  width: '62px',
                  color: data.tableHeaderText,
                }}
              >
                ক্রম
              </th>
              <th
                style={{
                  border: `1px solid ${data.tableHeaderBg}`,
                  padding: '9px 12px',
                  textAlign: 'center',
                  fontSize: '16px',
                  fontWeight: 800,
                  color: data.tableHeaderText,
                }}
              >
                বিবরণ
              </th>
              <th
                style={{
                  border: `1px solid ${data.tableHeaderBg}`,
                  padding: '9px 12px',
                  textAlign: 'center',
                  fontSize: '16px',
                  fontWeight: 800,
                  width: '155px',
                  color: data.tableHeaderText,
                }}
              >
                এমাউন্ট (৳)
              </th>
            </tr>
          </thead>
          <tbody>
            {data.items.map((item, idx) => {
              const rowAmtNum = parseAmountNumber(item.amount);
              const rowAmtDisplay =
                rowAmtNum !== null
                  ? `${formatBanglaCurrencyNumber(String(rowAmtNum))} ৳`
                  : item.amount.trim()
                    ? `${toBanglaDigits(item.amount.trim())} ৳`
                    : '০ ৳';
              return (
                <tr key={item.id}>
                  <td
                    style={{
                      border: `1px solid ${tableBorder}`,
                      padding: '9px 6px',
                      textAlign: 'center',
                      verticalAlign: 'top',
                      fontWeight: 700,
                      fontVariantNumeric: 'tabular-nums',
                      color: primaryText,
                    }}
                  >
                    {toBanglaDigits(idx + 1)}.
                  </td>
                  <td
                    style={{
                      border: `1px solid ${tableBorder}`,
                      padding: '9px 12px',
                      textAlign: 'left',
                      verticalAlign: 'top',
                      fontWeight: 600,
                      lineHeight: 1.45,
                      whiteSpace: 'pre-wrap',
                      color: primaryText,
                    }}
                  >
                    {item.description.trim() || '—'}
                  </td>
                  <td
                    style={{
                      border: `1px solid ${tableBorder}`,
                      padding: '9px 12px',
                      textAlign: 'right',
                      verticalAlign: 'top',
                      fontWeight: 700,
                      fontVariantNumeric: 'tabular-nums',
                      color: primaryText,
                    }}
                  >
                    {rowAmtDisplay}
                  </td>
                </tr>
              );
            })}

            <tr style={{ backgroundColor: stripBg }}>
              <td style={{ border: `1px solid ${tableBorder}`, padding: '9px 6px' }} />
              <td
                style={{
                  border: `1px solid ${tableBorder}`,
                  padding: '9px 12px',
                  textAlign: 'right',
                  fontWeight: 800,
                  fontSize: '15.5px',
                  color: primaryText,
                }}
              >
                সর্বমোট টাকা =
              </td>
              <td
                style={{
                  border: `1px solid ${tableBorder}`,
                  padding: '9px 12px',
                  textAlign: 'right',
                  fontWeight: 800,
                  fontSize: '16.5px',
                  fontVariantNumeric: 'tabular-nums',
                  color: darkCanvas ? '#F3D574' : primaryText,
                }}
              >
                {formattedTotal} ৳
              </td>
            </tr>
          </tbody>
        </table>

        {/* In Words Box (Italic) */}
        <div
          style={{
            padding: '9px 14px',
            backgroundColor: cardBg,
            border: `1px dashed ${tableBorder}`,
            borderRadius: '8px',
            fontSize: '15px',
            fontStyle: 'italic',
            color: primaryText,
          }}
        >
          <strong style={{ fontWeight: 800, fontStyle: 'italic' }}>কথায়: </strong>
          <span style={{ fontWeight: 600, fontStyle: 'italic' }}>
            {data.amountInWords.trim() || '—'}
          </span>
        </div>

        {/* Bottom Single-Bordered 12-Column Box (Payment 6 | QR 2 | Signatory 4) */}
        <div
          style={{
            marginTop: 'auto',
            border: `1px solid ${cardBorder}`,
            borderRadius: '8px',
            backgroundColor: cardBg,
            padding: '12px 14px',
            display: 'grid',
            gridTemplateColumns: 'repeat(12, minmax(0, 1fr))',
            gap: '12px',
            alignItems: 'end',
          }}
        >
          {/* Left 6 Columns: Payment Method */}
          <div style={{ gridColumn: 'span 6', alignSelf: 'stretch', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '8px' }}>
            <div>
              <div
                style={{
                  fontWeight: 800,
                  fontSize: '15px',
                  color: primaryText,
                  paddingBottom: '5px',
                  marginBottom: '6px',
                  borderBottom: `1px solid ${cardBorder}`,
                }}
              >
                পেমেন্ট পদ্ধতি
              </div>
              <div
                style={{
                  fontSize: '13px',
                  lineHeight: 1.55,
                  color: secondaryText,
                  whiteSpace: 'pre-wrap',
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                {data.paymentDetailsText.trim() || '—'}
              </div>
            </div>

            {data.paymentStatus !== 'উল্লেখ নেই' && (
              <div style={{ fontSize: '13px', fontWeight: 700, color: primaryText }}>
                <span>পেমেন্ট অবস্থা: </span>
                <span
                  style={{
                    color:
                      data.paymentStatus === 'পরিশোধিত'
                        ? darkCanvas
                          ? '#4ade80'
                          : '#15803d'
                        : data.paymentStatus === 'আংশিক পরিশোধিত'
                          ? darkCanvas
                            ? '#fbbf24'
                            : '#b45309'
                          : darkCanvas
                            ? '#f87171'
                            : '#b91c1c',
                  }}
                >
                  {data.paymentStatus}
                </span>
              </div>
            )}
          </div>

          {/* Center 2 Columns: Payment QR */}
          <div
            style={{
              gridColumn: 'span 2',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              alignSelf: 'center',
            }}
          >
            {data.showQrCode && qrDataUrl && (
              <div
                style={{
                  backgroundColor: '#ffffff',
                  padding: '6px',
                  borderRadius: '6px',
                  border: `1px solid ${cardBorder}`,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                }}
              >
                <img
                  src={qrDataUrl}
                  alt="পেমেন্ট QR"
                  style={{ width: '82px', height: '82px', display: 'block' }}
                />
                <div
                  style={{
                    fontSize: '10.5px',
                    fontWeight: 800,
                    color: '#0f172a',
                    marginTop: '3px',
                    whiteSpace: 'nowrap',
                  }}
                >
                  পেমেন্ট QR
                </div>
              </div>
            )}
          </div>

          {/* Right 4 Columns: Signatory */}
          <div
            style={{
              gridColumn: 'span 4',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'flex-end',
              textAlign: 'right',
            }}
          >
            {resolvedSignatureSrc && (
              <div
                style={{
                  width: '175px',
                  height: '52px',
                  display: 'flex',
                  alignItems: 'flex-end',
                  justifyContent: 'flex-end',
                  overflow: 'visible',
                  marginBottom: '4px',
                }}
              >
                <img
                  src={resolvedSignatureSrc}
                  alt="স্বাক্ষর"
                  onError={() => onImageError?.('signature')}
                  style={{
                    maxHeight: '48px',
                    maxWidth: '165px',
                    objectFit: 'contain',
                    transform: `translate(${data.signatureOffsetX}px, ${data.signatureOffsetY}px) scale(${
                      data.signatureZoom / 100
                    })`,
                    transformOrigin: 'center bottom',
                  }}
                />
              </div>
            )}

            <div
              style={{
                borderTop: `1.5px solid ${tableBorder}`,
                paddingTop: '5px',
                minWidth: '175px',
                fontSize: '13px',
                lineHeight: 1.4,
              }}
            >
              {data.signerName.trim() && (
                <div style={{ fontWeight: 800, fontSize: '14.5px', color: primaryText }}>
                  {data.signerName}
                </div>
              )}
              {data.signerTitle.trim() && (
                <div style={{ fontWeight: 600, color: secondaryText }}>{data.signerTitle}</div>
              )}
              {data.signerCompany.trim() && (
                <div style={{ fontWeight: 700, color: primaryText }}>{data.signerCompany}</div>
              )}
              {data.signerPhone.trim() && (
                <div
                  style={{
                    fontWeight: 600,
                    color: secondaryText,
                    fontVariantNumeric: 'tabular-nums',
                  }}
                >
                  {toBanglaDigits(data.signerPhone)}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Colored Footer Bar (Vertically & Horizontally Middle-Aligned) */}
      <div
        style={{
          position: 'relative',
          zIndex: 1,
          width: '100%',
          minHeight: '50px',
          backgroundColor: data.footerBg,
          color: data.footerTextColor,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          textAlign: 'center',
          padding: '10px 22px',
          fontSize: '14.5px',
          fontWeight: 700,
          boxSizing: 'border-box',
        }}
      >
        {data.footerText.trim()}
      </div>
    </div>
  );
};

export const MagicBillBuilder: React.FC = () => {
  const initialDraft = useMemo(() => loadDraftBill(), []);
  const [data, setData] = useState<MagicBillFormData>(initialDraft.data);
  const [activeRecordId, setActiveRecordId] = useState<string | null>(initialDraft.activeRecordId);
  const [savedBills, setSavedBills] = useState<SavedMagicBill[]>(loadSavedBills);
  const [page, setPage] = useState<BillMainPage>('builder');
  const [editorTab, setEditorTab] = useState<BillEditorTab>('info');
  const [newEventInput, setNewEventInput] = useState('');
  const [statusMessage, setStatusMessage] = useState('অটো-সেভ চালু আছে');
  const [qrDataUrl, setQrDataUrl] = useState('');

  // Saved Bills filters
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'সকল' | PaymentStatus>('সকল');

  // Auth & Cloud Sync state
  const [cloudUser, setCloudUser] = useState<{
    uid: string;
    email: string;
    source: 'firestore' | 'workspace';
  } | null>(null);
  const [isSyncingCloud, setIsSyncingCloud] = useState(false);

  // Preview scaling + export state
  const previewContainerRef = useRef<HTMLDivElement | null>(null);
  const previewInnerRef = useRef<HTMLDivElement | null>(null);
  const exportCanvasRef = useRef<HTMLDivElement | null>(null);
  const logoFileInputRef = useRef<HTMLInputElement | null>(null);
  const signatureFileInputRef = useRef<HTMLInputElement | null>(null);
  const watermarkFileInputRef = useRef<HTMLInputElement | null>(null);
  const jsonImportInputRef = useRef<HTMLInputElement | null>(null);

  const [previewScale, setPreviewScale] = useState(0.72);
  const [sheetMeasuredHeight, setSheetMeasuredHeight] = useState(INVOICE_MIN_HEIGHT);
  const [isExportingPng, setIsExportingPng] = useState(false);
  const [isExportingPdfMode, setIsExportingPdfMode] = useState<'portrait' | 'landscape' | null>(null);
  const [mediaAttemptIndex, setMediaAttemptIndex] = useState<
    Record<'logo' | 'signature' | 'watermark', number>
  >({
    logo: 0,
    signature: 0,
    watermark: 0,
  });
  const [exportInlineImages, setExportInlineImages] = useState<{
    logo: string;
    signature: string;
    watermark: string;
  } | null>(null);

  const totalAmount = useMemo(() => computeTotalAmount(data.items), [data.items]);

  // Persist draft in localStorage + compatibility bridge
  useEffect(() => {
    try {
      localStorage.setItem(
        BILL_DRAFT_STORAGE_KEY,
        JSON.stringify({ data, activeRecordId })
      );
      syncLegacyMoneyReceiptBridge(data, totalAmount);
    } catch {
      // Ignore quota errors
    }
  }, [data, activeRecordId, totalAmount]);

  // Monitor Firebase Auth on both Firestore project & Workspace app cleanly
  useEffect(() => {
    let firestoreUser: User | null = adminAuth.currentUser;
    let workspaceUser: User | null = auth.currentUser;

    const recompute = () => {
      if (firestoreUser?.email) {
        setCloudUser({ uid: firestoreUser.uid, email: firestoreUser.email, source: 'firestore' });
      } else if (workspaceUser?.email) {
        setCloudUser({ uid: workspaceUser.uid, email: workspaceUser.email, source: 'workspace' });
      } else {
        setCloudUser(null);
      }
    };

    recompute();
    const unsubAdmin = adminAuthConfigured
      ? onAuthStateChanged(adminAuth, (u) => {
          firestoreUser = u;
          recompute();
        })
      : () => undefined;
    const unsubWorkspace = onAuthStateChanged(auth, (u) => {
      workspaceUser = u;
      recompute();
    });

    return () => {
      unsubAdmin();
      unsubWorkspace();
    };
  }, []);

  // Build real scannable QR code data URL
  useEffect(() => {
    if (!data.showQrCode) {
      setQrDataUrl('');
      return;
    }

    const qrContent =
      data.customQrText.trim() ||
      [
        `Bill: ${data.billNo || 'INV'}`,
        `Date: ${data.billDate}`,
        `Client: ${data.clientName || 'N/A'}`,
        `Total: ${totalAmount} BDT`,
        `Status: ${data.paymentStatus}`,
        data.paymentDetailsText.split('\n')[0] || '',
      ]
        .filter(Boolean)
        .join(' | ');

    let cancelled = false;
    QRCode.toDataURL(qrContent, {
      width: 220,
      margin: 1,
      color: { dark: '#0f172a', light: '#ffffff' },
    })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl('');
      });

    return () => {
      cancelled = true;
    };
  }, [
    data.showQrCode,
    data.customQrText,
    data.billNo,
    data.billDate,
    data.clientName,
    data.paymentStatus,
    data.paymentDetailsText,
    totalAmount,
  ]);

  // Proportional responsive scale & live height measurement
  useEffect(() => {
    if (page !== 'builder') return;
    const containerEl = previewContainerRef.current;
    const sheetEl = previewInnerRef.current;
    if (!containerEl || !sheetEl) return;

    const updateMetrics = () => {
      const availW = containerEl.clientWidth;
      if (availW > 0) {
        const nextScale = Math.min(1, Math.max(0.28, availW / INVOICE_WIDTH));
        setPreviewScale(Number(nextScale.toFixed(3)));
      }
      const nextH = Math.max(INVOICE_MIN_HEIGHT, sheetEl.offsetHeight);
      setSheetMeasuredHeight(nextH);
    };

    updateMetrics();
    const ro = new ResizeObserver(updateMetrics);
    ro.observe(containerEl);
    ro.observe(sheetEl);
    return () => ro.disconnect();
  }, [page, data.items.length, data.subLine]);

  // Reset candidate attempt index when URL changes
  useEffect(() => {
    setMediaAttemptIndex((p) => ({ ...p, logo: 0 }));
  }, [data.logoUrl]);
  useEffect(() => {
    setMediaAttemptIndex((p) => ({ ...p, signature: 0 }));
  }, [data.signatureUrl]);
  useEffect(() => {
    setMediaAttemptIndex((p) => ({ ...p, watermark: 0 }));
  }, [data.watermarkUrl]);

  const imageCandidates = useMemo(
    () => ({
      logo: getReceiptImageCandidates(data.logoUrl),
      signature: getReceiptImageCandidates(data.signatureUrl),
      watermark: getReceiptImageCandidates(data.watermarkUrl),
    }),
    [data.logoUrl, data.signatureUrl, data.watermarkUrl]
  );

  const resolvedImages = useMemo(
    () => ({
      logo: imageCandidates.logo[mediaAttemptIndex.logo] || '',
      signature: imageCandidates.signature[mediaAttemptIndex.signature] || '',
      watermark: imageCandidates.watermark[mediaAttemptIndex.watermark] || '',
    }),
    [imageCandidates, mediaAttemptIndex]
  );

  const handleImageSlotError = (slot: 'logo' | 'signature' | 'watermark') => {
    setMediaAttemptIndex((prev) => ({
      ...prev,
      [slot]: prev[slot] + 1,
    }));
  };

  const updateField = <K extends keyof MagicBillFormData>(key: K, value: MagicBillFormData[K]) => {
    setData((prev) => ({ ...prev, [key]: value }));
  };

  const persistSavedList = (nextList: SavedMagicBill[]) => {
    const capped = nextList.slice(0, MAX_SAVED_BILLS);
    setSavedBills(capped);
    try {
      localStorage.setItem(BILL_SAVED_STORAGE_KEY, JSON.stringify(capped));
    } catch {
      setStatusMessage('লোকাল স্টোরেজ পূর্ণ — ছবি ছোট করে সেভ করুন');
    }
  };

  // Handle Google Cloud Sync Login
  const handleCloudLogin = async () => {
    setIsSyncingCloud(true);
    const provider = new GoogleAuthProvider();
    try {
      const res = await signInWithPopup(adminAuth, provider);
      setStatusMessage(`সিঙ্ক যুক্ত: ${res.user.email || 'অ্যাকাউন্ট'}`);
    } catch (primaryErr) {
      const primaryCode = (primaryErr as { code?: string })?.code || '';
      if (primaryCode === 'auth/unauthorized-domain') {
        setStatusMessage(
          'এই ডোমেইন Firebase Authorized Domains-এ যোগ নেই (লোকাল সেভ চালু আছে)'
        );
        setIsSyncingCloud(false);
        return;
      }
      try {
        const resFallback = await signInWithPopup(auth, provider);
        setStatusMessage(`লগইন সম্পন্ন: ${resFallback.user.email || 'অ্যাকাউন্ট'}`);
      } catch (fallbackErr) {
        const fallbackCode = (fallbackErr as { code?: string })?.code || '';
        setStatusMessage(
          fallbackCode === 'auth/unauthorized-domain'
            ? 'এই ডোমেইন Firebase Authorized Domains-এ যোগ নেই (লোকাল সেভ চালু আছে)'
            : 'গুগল লগইন সম্পন্ন হয়নি, লোকাল সেভ চালু আছে'
        );
      }
    } finally {
      setIsSyncingCloud(false);
    }
  };

  const handleCloudLogout = async () => {
    setIsSyncingCloud(true);
    try {
      await Promise.allSettled([signOut(adminAuth), signOut(auth)]);
      setStatusMessage('ক্লাউড সিঙ্ক থেকে লগআউট হয়েছে');
    } finally {
      setIsSyncingCloud(false);
    }
  };

  const syncSingleBillToFirestore = async (record: SavedMagicBill): Promise<boolean> => {
    const fsUser = adminAuth.currentUser;
    if (!fsUser) return false;
    try {
      // Strip giant inline base64 images over 150KB if needed so Firestore doc stays comfortably below 1MB
      const safeData: MagicBillFormData = {
        ...record.data,
        logoUrl:
          record.data.logoUrl.startsWith('data:') && record.data.logoUrl.length > 200_000
            ? ''
            : record.data.logoUrl,
        signatureUrl:
          record.data.signatureUrl.startsWith('data:') && record.data.signatureUrl.length > 200_000
            ? ''
            : record.data.signatureUrl,
        watermarkUrl:
          record.data.watermarkUrl.startsWith('data:') && record.data.watermarkUrl.length > 200_000
            ? ''
            : record.data.watermarkUrl,
      };
      const safeId = record.id.replace(/[^a-zA-Z0-9_-]/g, '-');
      await setDoc(doc(db, 'invoices', safeId), {
        ownerUid: fsUser.uid,
        ownerEmail: fsUser.email || '',
        billNo: record.billNo.slice(0, 80),
        billDate: record.billDate.slice(0, 40),
        clientName: record.clientName.slice(0, 200),
        paymentStatus: record.paymentStatus,
        totalAmount: record.totalAmount,
        updatedAt: record.updatedAt,
        data: safeData,
      });
      return true;
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `invoices/${record.id}`);
      return false;
    }
  };

  const handleSaveBill = async () => {
    const id = activeRecordId || `bill-${Date.now()}`;
    const record: SavedMagicBill = {
      id,
      updatedAt: new Date().toISOString(),
      billNo: data.billNo.trim() || generateNextBillNumber(),
      billDate: data.billDate,
      clientName: data.clientName.trim() || 'অজানা ক্লায়েন্ট',
      paymentStatus: data.paymentStatus,
      totalAmount,
      data: { ...data },
      syncedToCloud: false,
    };

    const existingWithoutCurrent = savedBills.filter((b) => b.id !== id);
    const updatedList = [record, ...existingWithoutCurrent].slice(0, MAX_SAVED_BILLS);
    setActiveRecordId(id);
    persistSavedList(updatedList);

    if (adminAuth.currentUser) {
      setIsSyncingCloud(true);
      const synced = await syncSingleBillToFirestore(record);
      setIsSyncingCloud(false);
      if (synced) {
        const marked = updatedList.map((b) => (b.id === id ? { ...b, syncedToCloud: true } : b));
        persistSavedList(marked);
        setStatusMessage(`বিল (${toBanglaDigits(record.billNo)}) লোকাল ও ক্লাউডে সংরক্ষণ হয়েছে`);
        return;
      }
    }

    setStatusMessage(`বিল (${toBanglaDigits(record.billNo)}) লোকাল স্টোরেজে সংরক্ষিত হয়েছে`);
  };

  const handlePullFromCloud = async () => {
    const fsUser = adminAuth.currentUser;
    if (!fsUser) {
      setStatusMessage('ক্লাউড থেকে আনতে Firestore অনুমোদিত গুগল অ্যাকাউন্ট দিয়ে লগইন করুন');
      return;
    }
    setIsSyncingCloud(true);
    try {
      const q = query(
        collection(db, 'invoices'),
        where('ownerUid', '==', fsUser.uid),
        limit(MAX_SAVED_BILLS)
      );
      const snap = await getDocs(q);
      const cloudRecords: SavedMagicBill[] = [];
      snap.forEach((docSnap) => {
        const d = docSnap.data() as Partial<SavedMagicBill>;
        if (d.data) {
          cloudRecords.push({
            id: docSnap.id,
            updatedAt: d.updatedAt || new Date().toISOString(),
            billNo: d.billNo || 'INV',
            billDate: d.billDate || getTodayIsoDate(),
            clientName: d.clientName || 'ক্লায়েন্ট',
            paymentStatus: (d.paymentStatus as PaymentStatus) || 'উল্লেখ নেই',
            totalAmount: Number(d.totalAmount || 0),
            data: { ...createInitialBillData(true), ...d.data },
            syncedToCloud: true,
          });
        }
      });

      const mergedMap = new Map<string, SavedMagicBill>();
      [...cloudRecords, ...savedBills].forEach((b) => {
        const existing = mergedMap.get(b.id);
        if (!existing || b.updatedAt > existing.updatedAt) {
          mergedMap.set(b.id, b);
        }
      });
      const mergedList = Array.from(mergedMap.values())
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
        .slice(0, MAX_SAVED_BILLS);
      persistSavedList(mergedList);
      setStatusMessage(`ক্লাউড থেকে ${toBanglaDigits(cloudRecords.length)}টি বিল সিঙ্ক হয়েছে`);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'invoices');
      setStatusMessage('ক্লাউড সিঙ্কে অনুমতি বা নেটওয়ার্ক সমস্যা হয়েছে');
    } finally {
      setIsSyncingCloud(false);
    }
  };

  const handlePushAllToCloud = async () => {
    if (!adminAuth.currentUser) {
      setStatusMessage('আপলোড করতে প্রথমে ক্লাউড সিঙ্ক লগইন করুন');
      return;
    }
    setIsSyncingCloud(true);
    let okCount = 0;
    const nextList: SavedMagicBill[] = [];
    for (const bill of savedBills) {
      const ok = await syncSingleBillToFirestore(bill);
      if (ok) okCount++;
      nextList.push(ok ? { ...bill, syncedToCloud: true } : bill);
    }
    persistSavedList(nextList);
    setIsSyncingCloud(false);
    setStatusMessage(`${toBanglaDigits(okCount)}টি বিল ক্লাউডে সিঙ্ক হয়েছে`);
  };

  const handleCreateNewBill = () => {
    const fresh = createInitialBillData(true);
    fresh.billNo = generateNextBillNumber();
    fresh.billDate = getTodayIsoDate();
    setData(fresh);
    setActiveRecordId(null);
    setPage('builder');
    setStatusMessage(`নতুন বিল (${fresh.billNo}) তৈরি হয়েছে`);
  };

  const handleSaveBrandAsDefault = () => {
    const brandDefaults: BillBrandDefaults = {
      mainTitle: data.mainTitle,
      subLine: data.subLine,
      paymentDetailsText: data.paymentDetailsText,
      signerName: data.signerName,
      signerTitle: data.signerTitle,
      signerCompany: data.signerCompany,
      signerPhone: data.signerPhone,
      footerText: data.footerText,
      logoUrl: data.logoUrl,
      logoOffsetX: data.logoOffsetX,
      logoOffsetY: data.logoOffsetY,
      logoZoom: data.logoZoom,
      signatureUrl: data.signatureUrl,
      signatureOffsetX: data.signatureOffsetX,
      signatureOffsetY: data.signatureOffsetY,
      signatureZoom: data.signatureZoom,
      watermarkUrl: data.watermarkUrl,
      watermarkOffsetX: data.watermarkOffsetX,
      watermarkOffsetY: data.watermarkOffsetY,
      watermarkScale: data.watermarkScale,
      watermarkOpacity: data.watermarkOpacity,
      pageBgColor: data.pageBgColor,
      borderColor: data.borderColor,
      tableHeaderBg: data.tableHeaderBg,
      tableHeaderText: data.tableHeaderText,
      footerBg: data.footerBg,
      footerTextColor: data.footerTextColor,
    };
    try {
      localStorage.setItem(BILL_BRAND_DEFAULTS_KEY, JSON.stringify(brandDefaults));
      setStatusMessage('বর্তমান লোগো, স্বাক্ষর ও রঙ ডিফল্ট হিসেবে সংরক্ষিত হয়েছে');
    } catch {
      setStatusMessage('ডিফল্ট সেভ করতে সমস্যা হয়েছে (ছবি বড় হতে পারে)');
    }
  };

  // Event option handlers
  const handleToggleEventOption = (id: string) => {
    updateField(
      'eventOptions',
      data.eventOptions.map((ev) => (ev.id === id ? { ...ev, checked: !ev.checked } : ev))
    );
  };

  const handleRenameEventOption = (id: string, label: string) => {
    updateField(
      'eventOptions',
      data.eventOptions.map((ev) => (ev.id === id ? { ...ev, label } : ev))
    );
  };

  const handleDeleteEventOption = (id: string) => {
    updateField(
      'eventOptions',
      data.eventOptions.filter((ev) => ev.id !== id)
    );
  };

  const handleAddEventOption = () => {
    const label = newEventInput.trim();
    if (!label) return;
    updateField('eventOptions', [
      ...data.eventOptions,
      { id: `ev-${Date.now()}`, label, checked: true },
    ]);
    setNewEventInput('');
  };

  // Table line item handlers
  const handleAddItem = () => {
    if (data.items.length >= MAX_LINE_ITEMS) {
      setStatusMessage(`সর্বোচ্চ ${toBanglaDigits(MAX_LINE_ITEMS)}টি সারি যোগ করা যাবে`);
      return;
    }
    updateField('items', [
      ...data.items,
      { id: `item-${Date.now()}`, description: '', amount: '' },
    ]);
  };

  const handleUpdateItem = (id: string, field: 'description' | 'amount', value: string) => {
    const nextItems = data.items.map((item) => (item.id === id ? { ...item, [field]: value } : item));
    const nextTotal = computeTotalAmount(nextItems);
    const words = numberToBanglaWords(nextTotal);
    setData((prev) => ({
      ...prev,
      items: nextItems,
      amountInWords: field === 'amount' && words ? words : prev.amountInWords,
    }));
  };

  const handleRemoveItem = (id: string) => {
    if (data.items.length <= 1) return;
    const nextItems = data.items.filter((item) => item.id !== id);
    const nextTotal = computeTotalAmount(nextItems);
    const words = numberToBanglaWords(nextTotal);
    setData((prev) => ({
      ...prev,
      items: nextItems,
      amountInWords: words || prev.amountInWords,
    }));
  };

  // Payment quick-insert handlers
  const appendPaymentLine = (line: string) => {
    const current = data.paymentDetailsText.trim();
    const lines = current ? current.split('\n') : [];
    const prefix = line.split(':')[0];
    const filtered = lines.filter((l) => !l.startsWith(prefix));
    filtered.push(line);
    updateField('paymentDetailsText', filtered.join('\n'));
  };

  // Image uploads (with PNG transparency preservation)
  const handleUploadImage = async (
    file: File | undefined,
    slot: 'logo' | 'signature' | 'watermark'
  ) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setStatusMessage('শুধুমাত্র ইমেজ ফাইল (PNG/JPG/WEBP) নির্বাচন করুন');
      return;
    }
    try {
      const compressed = await compressReceiptImageFile(file, slot === 'watermark' ? 950 : 750);
      if (slot === 'logo') updateField('logoUrl', compressed);
      else if (slot === 'signature') updateField('signatureUrl', compressed);
      else updateField('watermarkUrl', compressed);
      setStatusMessage('ইমেজ কম্প্রেস করে যুক্ত করা হয়েছে');
    } catch {
      setStatusMessage('ইমেজ আপলোড প্রসেস করা যায়নি');
    }
  };

  // Export captures (3x PNG + Portrait 1x PDF + Landscape 2x PDF)
  const captureInvoicePngDataUrl = async (): Promise<{ dataUrl: string; width: number; height: number }> => {
    const [inlineLogo, inlineSignature, inlineWatermark] = await Promise.all([
      data.logoUrl.trim() ? inlineImageFromCandidates(data.logoUrl).catch(() => '') : Promise.resolve(''),
      data.signatureUrl.trim()
        ? inlineImageFromCandidates(data.signatureUrl).catch(() => '')
        : Promise.resolve(''),
      data.watermarkUrl.trim()
        ? inlineImageFromCandidates(data.watermarkUrl).catch(() => '')
        : Promise.resolve(''),
    ]);

    setExportInlineImages({
      logo: inlineLogo,
      signature: inlineSignature,
      watermark: inlineWatermark,
    });

    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    if ('fonts' in document) {
      await document.fonts.ready.catch(() => undefined);
    }

    const node = exportCanvasRef.current;
    if (!node) throw new Error('প্রিভিউ ক্যানভাস পাওয়া যায়নি');

    const actualHeight = Math.max(INVOICE_MIN_HEIGHT, node.scrollHeight || INVOICE_MIN_HEIGHT);

    try {
      let dataUrl: string;
      try {
        dataUrl = await toPng(node, {
          pixelRatio: 3,
          width: INVOICE_WIDTH,
          height: actualHeight,
          cacheBust: true,
        });
      } catch {
        dataUrl = await toPng(node, {
          pixelRatio: 3,
          width: INVOICE_WIDTH,
          height: actualHeight,
          skipFonts: true,
        });
      }
      return { dataUrl, width: INVOICE_WIDTH, height: actualHeight };
    } finally {
      setExportInlineImages(null);
    }
  };

  const handleDownloadPng = async () => {
    setIsExportingPng(true);
    setStatusMessage('৩x PNG ইমেজ তৈরি হচ্ছে...');
    try {
      const { dataUrl } = await captureInvoicePngDataUrl();
      const safeBill = (data.billNo || 'bill').replace(/[^a-zA-Z0-9_-]/g, '-');
      const link = document.createElement('a');
      link.download = `Magic-Show-Bill-${safeBill}.png`;
      link.href = dataUrl;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setStatusMessage('PNG ইমেজ ডাউনলোড সম্পন্ন হয়েছে');
    } catch {
      setStatusMessage('PNG ডাউনলোড ব্যর্থ হয়েছে');
    } finally {
      setIsExportingPng(false);
    }
  };

  const handleDownloadPdf = async (mode: 'portrait' | 'landscape') => {
    setIsExportingPdfMode(mode);
    setStatusMessage('PDF তৈরি হচ্ছে...');
    try {
      const { dataUrl, width, height } = await captureInvoicePngDataUrl();
      const aspect = width / height;
      const safeBill = (data.billNo || 'bill').replace(/[^a-zA-Z0-9_-]/g, '-');

      if (mode === 'portrait') {
        // A4 Portrait: 210mm x 297mm
        const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
        const maxW = 192;
        const maxH = 279;
        let renderW = maxW;
        let renderH = renderW / aspect;
        if (renderH > maxH) {
          renderH = maxH;
          renderW = renderH * aspect;
        }
        const x = (210 - renderW) / 2;
        const y = (297 - renderH) / 2;
        pdf.addImage(dataUrl, 'PNG', x, y, renderW, renderH, undefined, 'FAST');
        pdf.save(`Magic-Show-Bill-A4-${safeBill}.pdf`);
      } else {
        // A4 Landscape: 297mm x 210mm with 2 side-by-side bills + centered vertical cut line
        const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
        const halfW = 148.5;
        const padX = 7;
        const padY = 8;
        const maxSlotW = halfW - padX * 2;
        const maxSlotH = 210 - padY * 2;

        let renderW = maxSlotW;
        let renderH = renderW / aspect;
        if (renderH > maxSlotH) {
          renderH = maxSlotH;
          renderW = renderH * aspect;
        }

        const y = (210 - renderH) / 2;
        const x1 = (halfW - renderW) / 2;
        const x2 = halfW + (halfW - renderW) / 2;

        pdf.addImage(dataUrl, 'PNG', x1, y, renderW, renderH, undefined, 'FAST');
        pdf.addImage(dataUrl, 'PNG', x2, y, renderW, renderH, undefined, 'FAST');

        pdf.setDrawColor(160, 168, 180);
        pdf.setLineWidth(0.35);
        if (typeof (pdf as any).setLineDashPattern === 'function') {
          (pdf as any).setLineDashPattern([2.5, 2.5], 0);
        }
        pdf.line(halfW, 5, halfW, 205);

        pdf.save(`Magic-Show-Bill-2up-${safeBill}.pdf`);
      }

      setStatusMessage('PDF ডাউনলোড সম্পন্ন হয়েছে');
    } catch {
      setStatusMessage('PDF ডাউনলোড ব্যর্থ হয়েছে');
    } finally {
      setIsExportingPdfMode(null);
    }
  };

  // JSON & CSV Export / Import
  const handleExportJsonBackup = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      app: 'বিল ফর ম্যাজিক শো',
      brandDefaults: loadBrandDefaults(),
      bills: savedBills,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Magic-Show-Bills-Backup-${getTodayIsoDate()}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setStatusMessage('JSON ডাটাবেস ব্যাকআপ ডাউনলোড হয়েছে');
  };

  const handleExportCsv = () => {
    const escapeCsv = (val: string) => `"${String(val).replace(/"/g, '""')}"`;
    const headers = ['বিল নং', 'তারিখ', 'ক্লায়েন্ট', 'মোবাইল', 'সর্বমোট টাকা', 'পেমেন্ট অবস্থা', 'সর্বশেষ আপডেট'];
    const rows = savedBills.map((b) =>
      [
        b.billNo,
        formatBanglaSlashDate(b.billDate),
        b.clientName,
        b.data.clientMobile || '',
        String(b.totalAmount),
        b.paymentStatus,
        b.updatedAt,
      ]
        .map(escapeCsv)
        .join(',')
    );
    const csvContent = `\uFEFF${[headers.map(escapeCsv).join(','), ...rows].join('\n')}`;
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Magic-Show-Bills-${getTodayIsoDate()}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setStatusMessage('CSV ফাইল এক্সপোর্ট সম্পন্ন হয়েছে');
  };

  const handleImportJsonFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as {
        bills?: SavedMagicBill[];
        brandDefaults?: BillBrandDefaults;
      };
      if (parsed.brandDefaults && typeof parsed.brandDefaults === 'object') {
        localStorage.setItem(BILL_BRAND_DEFAULTS_KEY, JSON.stringify(parsed.brandDefaults));
      }
      if (Array.isArray(parsed.bills)) {
        const sanitized: SavedMagicBill[] = parsed.bills
          .filter((b) => b && typeof b === 'object' && b.data)
          .slice(0, MAX_SAVED_BILLS)
          .map((b) => ({
            id: String(b.id || `bill-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`),
            updatedAt: String(b.updatedAt || new Date().toISOString()),
            billNo: String(b.billNo || 'INV'),
            billDate: String(b.billDate || getTodayIsoDate()),
            clientName: String(b.clientName || 'ক্লায়েন্ট'),
            paymentStatus: (b.paymentStatus as PaymentStatus) || 'উল্লেখ নেই',
            totalAmount: Number(b.totalAmount || computeTotalAmount(b.data.items || [])),
            data: { ...createInitialBillData(false), ...b.data },
          }));
        persistSavedList(sanitized);
        setStatusMessage(`${toBanglaDigits(sanitized.length)}টি বিল রিস্টোর করা হয়েছে`);
      } else {
        setStatusMessage('বৈধ বিল ব্যাকআপ ফাইল নির্বাচন করুন');
      }
    } catch {
      setStatusMessage('JSON ফাইল পড়তে সমস্যা হয়েছে');
    }
  };

  // Saved bills actions
  const handleOpenSavedBill = (bill: SavedMagicBill) => {
    setData({ ...createInitialBillData(false), ...bill.data });
    setActiveRecordId(bill.id);
    setPage('builder');
    setStatusMessage(`বিল (${toBanglaDigits(bill.billNo)}) লোড করা হয়েছে`);
  };

  const handleDuplicateSavedBill = (bill: SavedMagicBill) => {
    const clonedData: MagicBillFormData = {
      ...bill.data,
      billNo: generateNextBillNumber(),
      billDate: getTodayIsoDate(),
    };
    setData(clonedData);
    setActiveRecordId(null);
    setPage('builder');
    setStatusMessage(`বিল ডুপ্লিকেট করে নতুন বিল (${clonedData.billNo}) খোলা হয়েছে`);
  };

  const handleDeleteSavedBill = async (id: string) => {
    const nextList = savedBills.filter((b) => b.id !== id);
    persistSavedList(nextList);
    if (activeRecordId === id) setActiveRecordId(null);
    if (adminAuth.currentUser) {
      await deleteDoc(doc(db, 'invoices', id)).catch(() => undefined);
    }
    setStatusMessage('সংরক্ষিত বিল মুছে ফেলা হয়েছে');
  };

  const filteredSavedBills = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return savedBills.filter((bill) => {
      if (statusFilter !== 'সকল' && bill.paymentStatus !== statusFilter) return false;
      if (!q) return true;
      const haystack = [
        bill.billNo,
        bill.clientName,
        bill.data.clientMobile,
        bill.data.clientAddress,
        ...bill.data.items.map((i) => i.description),
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [savedBills, searchQuery, statusFilter]);

  const totalSavedSum = useMemo(
    () => savedBills.reduce((acc, b) => acc + (Number(b.totalAmount) || 0), 0),
    [savedBills]
  );

  return (
    <div
      className="space-y-4 text-zinc-100 w-full"
      style={{ fontFamily: "'Aikya', 'Plus Jakarta Sans', 'Hind Siliguri', sans-serif" }}
    >
      {/* Hidden File Inputs */}
      <input
        ref={logoFileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          void handleUploadImage(e.target.files?.[0], 'logo');
          e.target.value = '';
        }}
      />
      <input
        ref={signatureFileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          void handleUploadImage(e.target.files?.[0], 'signature');
          e.target.value = '';
        }}
      />
      <input
        ref={watermarkFileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          void handleUploadImage(e.target.files?.[0], 'watermark');
          e.target.value = '';
        }}
      />
      <input
        ref={jsonImportInputRef}
        type="file"
        accept=".json,application/json"
        className="hidden"
        onChange={(e) => {
          void handleImportJsonFile(e.target.files?.[0]);
          e.target.value = '';
        }}
      />

      {/* Offscreen Unscaled Invoice Sheet for Crisp 3x PNG / PDF Export */}
      <div
        aria-hidden="true"
        style={{
          position: 'fixed',
          left: '-10000px',
          top: '0px',
          width: `${INVOICE_WIDTH}px`,
          pointerEvents: 'none',
          zIndex: -1,
        }}
      >
        <div ref={exportCanvasRef} style={{ width: `${INVOICE_WIDTH}px` }}>
          <InvoiceSheetCanvas
            data={data}
            qrDataUrl={qrDataUrl}
            resolvedLogoSrc={exportInlineImages ? exportInlineImages.logo : resolvedImages.logo}
            resolvedSignatureSrc={
              exportInlineImages ? exportInlineImages.signature : resolvedImages.signature
            }
            resolvedWatermarkSrc={
              exportInlineImages ? exportInlineImages.watermark : resolvedImages.watermark
            }
          />
        </div>
      </div>

      {/* ============================================================== */}
      {/* ১. বিল সাব-নেভিগেশন বার (কোনো "হোম পেজ" ব্যাক বাটন নেই)      */}
      {/* ============================================================== */}
      <div className="bg-[#111120] border border-[#F3D574]/30 rounded-2xl px-3.5 py-3 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div className="flex items-center gap-2.5 shrink-0">
          <img
            src={toAppAssetUrl('/assets/aistudio/Bill_Logo_831f8727.png')}
            alt="বিল ফর ম্যাজিক শো"
            className="w-9 h-9 object-contain rounded-xl bg-white/5 p-1 border border-[#F3D574]/30"
          />
          <div>
            <h2 className="text-base sm:text-lg font-extrabold tracking-tight" style={{ color: '#F3D574' }}>
              বিল ফর ম্যাজিক শো
            </h2>
            <p className="text-[11px] text-zinc-400">{statusMessage}</p>
          </div>
        </div>

        {/* Center 3 Page Tabs */}
        <div className="flex items-center gap-1.5 flex-wrap bg-[#0b0b16] p-1 rounded-xl border border-white/10">
          {[
            { id: 'builder' as BillMainPage, label: 'বিল তৈরি', icon: 'fa-file-invoice-dollar' },
            {
              id: 'saved' as BillMainPage,
              label: `সংরক্ষিত বিল (${toBanglaDigits(savedBills.length)}/${toBanglaDigits(MAX_SAVED_BILLS)})`,
              icon: 'fa-folder-open',
            },
            { id: 'sync' as BillMainPage, label: 'ডাটাবেস ও সিঙ্ক', icon: 'fa-cloud' },
          ].map((tab) => {
            const active = page === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setPage(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[#F3D574] text-[#111120]'
                    : 'text-zinc-300 hover:text-white hover:bg-white/5'
                }`}
              >
                <i className={`fa-solid ${tab.icon} text-[11px]`}></i>
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Right Primary Button: + নতুন বিল */}
        <button
          type="button"
          onClick={handleCreateNewBill}
          className="bg-[#F3D574] hover:brightness-105 text-[#111120] font-extrabold px-4 py-2 rounded-xl text-xs flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
        >
          <i className="fa-solid fa-plus"></i>
          <span>+ নতুন বিল</span>
        </button>
      </div>

      {/* ============================================================== */}
      {/* ২. "বিল তৈরি" পেজ (১২-কলাম গ্রিড: বাম ৫ এডিটর, ডান ৭ প্রিভিউ)  */}
      {/* ============================================================== */}
      {page === 'builder' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
          {/* LEFT 5 COLUMNS: SYNC BAR + 4-TAB INVOICE EDITOR */}
          <div className="xl:col-span-5 space-y-3">
            {/* ক) বাম পাশে ক্লাউড সিঙ্ক ও সেভ টুলবার */}
            <div className="bg-[#111120] border border-white/10 rounded-2xl p-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                {cloudUser ? (
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="text-[11px] font-bold text-emerald-300 truncate max-w-[180px]">
                      সিঙ্ক: {cloudUser.email}
                    </span>
                    <button
                      type="button"
                      onClick={handleCloudLogout}
                      disabled={isSyncingCloud}
                      className="text-[10px] px-2 py-1 rounded-lg bg-white/5 hover:bg-red-500/20 text-zinc-300 hover:text-red-300 border border-white/10 cursor-pointer"
                    >
                      লগআউট
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={handleCloudLogin}
                    disabled={isSyncingCloud}
                    className="px-3 py-1.5 rounded-xl bg-[#1a1a2e] hover:bg-[#23233d] border border-[#F3D574]/35 text-[#F3D574] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <i className={`fa-solid ${isSyncingCloud ? 'fa-spinner fa-spin' : 'fa-cloud-arrow-up'}`}></i>
                    <span>ক্লাউড সিঙ্ক লগইন</span>
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={handleSaveBill}
                disabled={isSyncingCloud}
                className="bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-[#041f18] font-extrabold px-3.5 py-1.5 rounded-xl text-xs flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <i className="fa-solid fa-floppy-disk"></i>
                <span>বিল সংরক্ষণ করুন</span>
              </button>
            </div>

            {/* খ) ইনভয়েস এডিটর কার্ড (৪টি সাব-ট্যাব) */}
            <div className="bg-[#111120] border border-white/10 rounded-2xl overflow-hidden">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1 p-2 bg-[#17172b] border-b border-white/10">
                {[
                  { id: 'info' as BillEditorTab, label: 'তথ্য ও ধরন', icon: 'fa-address-card' },
                  { id: 'items' as BillEditorTab, label: 'হিসাব ও পেমেন্ট', icon: 'fa-calculator' },
                  { id: 'media' as BillEditorTab, label: 'লোগো ও স্বাক্ষর', icon: 'fa-images' },
                  { id: 'theme' as BillEditorTab, label: 'রঙ ও থিম', icon: 'fa-palette' },
                ].map((tab) => {
                  const active = editorTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setEditorTab(tab.id)}
                      className={`px-2 py-2 rounded-xl text-[11px] font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#F3D574] text-[#111120]'
                          : 'bg-[#0e0e1b] text-zinc-300 hover:text-white border border-white/10'
                      }`}
                    >
                      <i className={`fa-solid ${tab.icon} text-[10px]`}></i>
                      <span>{tab.label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="p-3.5 space-y-4 text-xs">
                {/* ---------------- SUB-TAB 1: তথ্য ও ধরন ---------------- */}
                {editorTab === 'info' && (
                  <>
                    {/* শিরোনাম ও সাধারণ তথ্য */}
                    <div className="bg-[#161628] border border-white/10 rounded-xl p-3 space-y-2.5">
                      <div className="font-extrabold text-[#F3D574] border-b border-white/10 pb-1.5">
                        শিরোনাম ও সাধারণ তথ্য
                      </div>

                      <div>
                        <label className="block text-zinc-300 font-semibold mb-1">মূল শিরোনাম:</label>
                        <input
                          type="text"
                          value={data.mainTitle}
                          onChange={(e) => updateField('mainTitle', e.target.value)}
                          placeholder="বিল (Invoice)"
                          className="w-full bg-[#0d0d1a] border border-white/15 rounded-xl px-3 py-2 text-white focus:border-[#F3D574] outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-zinc-300 font-semibold mb-1">
                          ঐচ্ছিক সাব-লাইন (খালি রাখলে দেখাবে না):
                        </label>
                        <input
                          type="text"
                          value={data.subLine}
                          onChange={(e) => updateField('subLine', e.target.value)}
                          placeholder="প্রতিষ্ঠানের নাম / ঠিকানা..."
                          className="w-full bg-[#0d0d1a] border border-white/15 rounded-xl px-3 py-2 text-white focus:border-[#F3D574] outline-none"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-2.5">
                        <div>
                          <label className="block text-zinc-300 font-semibold mb-1">বিল নং:</label>
                          <div className="flex items-center gap-1.5">
                            <input
                              type="text"
                              value={data.billNo}
                              onChange={(e) => updateField('billNo', e.target.value)}
                              placeholder="INV-১০৫০"
                              className="flex-1 min-w-0 bg-[#0d0d1a] border border-white/15 rounded-xl px-2.5 py-2 text-white tabular-nums focus:border-[#F3D574] outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => updateField('billNo', generateNextBillNumber())}
                              title="নতুন বিল নং তৈরি করুন"
                              className="px-2.5 py-2 rounded-xl bg-[#22223a] hover:bg-[#F3D574] hover:text-[#111120] text-[#F3D574] border border-white/10 cursor-pointer shrink-0"
                            >
                              <i className="fa-solid fa-arrows-rotate text-[11px]"></i>
                            </button>
                          </div>
                        </div>

                        <div>
                          <label className="block text-zinc-300 font-semibold mb-1">তারিখ:</label>
                          <input
                            type="date"
                            value={data.billDate}
                            onChange={(e) => updateField('billDate', e.target.value)}
                            className="w-full bg-[#0d0d1a] border border-white/15 rounded-xl px-2.5 py-2 text-white tabular-nums focus:border-[#F3D574] outline-none"
                          />
                        </div>
                      </div>
                    </div>

                    {/* ক্লায়েন্ট ইনফরমেশন */}
                    <div className="bg-[#161628] border border-white/10 rounded-xl p-3 space-y-2.5">
                      <div className="font-extrabold text-cyan-300 border-b border-white/10 pb-1.5">
                        ক্লায়েন্ট ইনফরমেশন
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div>
                          <label className="block text-zinc-300 font-semibold mb-1">নাম:</label>
                          <input
                            type="text"
                            value={data.clientName}
                            onChange={(e) => updateField('clientName', e.target.value)}
                            placeholder="ক্লায়েন্টের নাম..."
                            className="w-full bg-[#0d0d1a] border border-white/15 rounded-xl px-3 py-2 text-white focus:border-cyan-400 outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-zinc-300 font-semibold mb-1">মোবাইল:</label>
                          <input
                            type="text"
                            value={data.clientMobile}
                            onChange={(e) => updateField('clientMobile', e.target.value)}
                            placeholder="+৮৮০১..."
                            className="w-full bg-[#0d0d1a] border border-white/15 rounded-xl px-3 py-2 text-white tabular-nums focus:border-cyan-400 outline-none"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-zinc-300 font-semibold mb-1">
                          প্রতিষ্ঠানের নাম ও ঠিকানা:
                        </label>
                        <textarea
                          rows={2}
                          value={data.clientAddress}
                          onChange={(e) => updateField('clientAddress', e.target.value)}
                          placeholder="অনুষ্ঠানের ভেন্যু, প্রতিষ্ঠানের নাম ও ঠিকানা..."
                          className="w-full bg-[#0d0d1a] border border-white/15 rounded-xl px-3 py-2 text-white focus:border-cyan-400 outline-none resize-none"
                        />
                      </div>
                    </div>

                    {/* অনুষ্ঠানের ধরন (এডিটযোগ্য চেকবক্স) */}
                    <div className="bg-[#161628] border border-white/10 rounded-xl p-3 space-y-2.5">
                      <div className="font-extrabold text-emerald-300 border-b border-white/10 pb-1.5">
                        অনুষ্ঠানের ধরন (এডিটযোগ্য চেকবক্স)
                      </div>

                      <div className="space-y-1.5">
                        {data.eventOptions.map((ev) => (
                          <div
                            key={ev.id}
                            className="flex items-center gap-2 bg-[#0d0d1a] border border-white/10 rounded-xl px-2.5 py-1.5"
                          >
                            <input
                              type="checkbox"
                              checked={ev.checked}
                              onChange={() => handleToggleEventOption(ev.id)}
                              className="w-4 h-4 accent-[#F3D574] cursor-pointer shrink-0"
                            />
                            <input
                              type="text"
                              value={ev.label}
                              onChange={(e) => handleRenameEventOption(ev.id, e.target.value)}
                              className="flex-1 min-w-0 bg-transparent text-white text-xs outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => handleDeleteEventOption(ev.id)}
                              className="text-zinc-400 hover:text-red-400 px-1.5 py-0.5 cursor-pointer"
                              title="মুছে ফেলুন"
                            >
                              <i className="fa-solid fa-trash text-[11px]"></i>
                            </button>
                          </div>
                        ))}
                      </div>

                      <div className="flex items-center gap-2 pt-1">
                        <input
                          type="text"
                          value={newEventInput}
                          onChange={(e) => setNewEventInput(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleAddEventOption();
                            }
                          }}
                          placeholder="নতুন অনুষ্ঠানের ধরন লিখুন..."
                          className="flex-1 bg-[#0d0d1a] border border-white/15 rounded-xl px-3 py-2 text-white focus:border-emerald-400 outline-none"
                        />
                        <button
                          type="button"
                          onClick={handleAddEventOption}
                          className="bg-emerald-500 hover:bg-emerald-400 text-[#041f18] font-extrabold px-3 py-2 rounded-xl text-xs cursor-pointer whitespace-nowrap"
                        >
                          যোগ করুন
                        </button>
                      </div>
                    </div>
                  </>
                )}

                {/* ---------------- SUB-TAB 2: হিসাব ও পেমেন্ট ---------------- */}
                {editorTab === 'items' && (
                  <>
                    {/* বিবরণ ও এমাউন্ট টেবিল */}
                    <div className="bg-[#161628] border border-white/10 rounded-xl p-3 space-y-2.5">
                      <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-1.5">
                        <span className="font-extrabold text-[#F3D574]">বিবরণ ও এমাউন্ট টেবিল</span>
                        <button
                          type="button"
                          onClick={handleAddItem}
                          className="bg-[#F3D574]/15 hover:bg-[#F3D574] text-[#F3D574] hover:text-[#111120] border border-[#F3D574]/40 px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition-colors"
                        >
                          + সারি যোগ
                        </button>
                      </div>

                      <div className="space-y-2">
                        {data.items.map((item, idx) => (
                          <div
                            key={item.id}
                            className="bg-[#0d0d1a] border border-white/10 rounded-xl p-2 space-y-2"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[11px] font-bold text-[#F3D574] tabular-nums">
                                ক্রম {toBanglaDigits(idx + 1)}
                              </span>
                              {data.items.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() => handleRemoveItem(item.id)}
                                  className="text-[11px] text-red-300 hover:text-red-200 cursor-pointer flex items-center gap-1"
                                >
                                  <i className="fa-solid fa-xmark"></i>
                                  <span>বাদ দিন</span>
                                </button>
                              )}
                            </div>
                            <div className="grid grid-cols-12 gap-2">
                              <input
                                type="text"
                                value={item.description}
                                onChange={(e) => handleUpdateItem(item.id, 'description', e.target.value)}
                                placeholder="বিবরণ লিখুন..."
                                className="col-span-8 bg-[#161628] border border-white/10 rounded-lg px-2.5 py-1.5 text-white outline-none focus:border-[#F3D574]"
                              />
                              <input
                                type="text"
                                inputMode="decimal"
                                value={item.amount}
                                onChange={(e) => handleUpdateItem(item.id, 'amount', e.target.value)}
                                placeholder="টাকা (৳)"
                                className="col-span-4 bg-[#161628] border border-white/10 rounded-lg px-2.5 py-1.5 text-emerald-300 font-bold tabular-nums outline-none focus:border-emerald-400"
                              />
                            </div>
                          </div>
                        ))}
                      </div>

                      <div className="flex items-center justify-between bg-[#0d0d1a] border border-emerald-500/30 rounded-xl px-3 py-2">
                        <span className="font-bold text-zinc-300">অটোমেটিক মোট টাকা:</span>
                        <span className="text-sm font-extrabold text-emerald-300 tabular-nums">
                          {formatBanglaCurrencyNumber(String(totalAmount))} ৳
                        </span>
                      </div>

                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <label className="text-zinc-300 font-semibold">
                            কথায় (ইটালিক ফন্টে দেখাবে):
                          </label>
                          <button
                            type="button"
                            onClick={() => {
                              const words = numberToBanglaWords(totalAmount);
                              if (words) updateField('amountInWords', words);
                            }}
                            className="text-[11px] font-bold text-[#F3D574] hover:underline cursor-pointer"
                          >
                            অটো-জেনারেট করুন
                          </button>
                        </div>
                        <input
                          type="text"
                          value={data.amountInWords}
                          onChange={(e) => updateField('amountInWords', e.target.value)}
                          placeholder="যেমন: পনেরো হাজার টাকা মাত্র"
                          className="w-full bg-[#0d0d1a] border border-white/15 rounded-xl px-3 py-2 text-white focus:border-[#F3D574] outline-none"
                        />
                      </div>
                    </div>

                    {/* পেমেন্ট পদ্ধতি ও QR কোড */}
                    <div className="bg-[#161628] border border-white/10 rounded-xl p-3 space-y-2.5">
                      <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-1.5">
                        <span className="font-extrabold text-cyan-300">পেমেন্ট পদ্ধতি ও QR কোড</span>
                        <button
                          type="button"
                          onClick={() => updateField('paymentDetailsText', DEFAULT_PAYMENT_LIST)}
                          className="text-[11px] font-bold text-cyan-300 hover:underline cursor-pointer"
                        >
                          ডিফল্ট তালিকা বসান
                        </button>
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => appendPaymentLine('বিকাশ (bKash): ০১৯২৩-৮৬৬২৮৩')}
                          className="px-2.5 py-1 rounded-lg bg-pink-500/15 hover:bg-pink-500/25 text-pink-200 border border-pink-500/30 text-[11px] font-bold cursor-pointer"
                        >
                          বিকাশ (bKash)
                        </button>
                        <button
                          type="button"
                          onClick={() => appendPaymentLine('নগদ (Nagad): ০১৯২৩-৮৬৬২৮৩')}
                          className="px-2.5 py-1 rounded-lg bg-orange-500/15 hover:bg-orange-500/25 text-orange-200 border border-orange-500/30 text-[11px] font-bold cursor-pointer"
                        >
                          নগদ (Nagad)
                        </button>
                        <button
                          type="button"
                          onClick={() => appendPaymentLine('রকেট (Rocket): ০১৯২৩-৮৬৬২৮৩')}
                          className="px-2.5 py-1 rounded-lg bg-purple-500/15 hover:bg-purple-500/25 text-purple-200 border border-purple-500/30 text-[11px] font-bold cursor-pointer"
                        >
                          রকেট (Rocket)
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            appendPaymentLine(
                              `ক্যাশ: ${formatBanglaCurrencyNumber(String(totalAmount))} ৳`
                            )
                          }
                          className="px-2.5 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-200 border border-emerald-500/30 text-[11px] font-bold cursor-pointer"
                        >
                          অটো-ফিল ক্যাশ
                        </button>
                        <button
                          type="button"
                          onClick={() => appendPaymentLine('ব্যাংক অ্যাকাউন্ট: 139.151.43382 (DBBL)')}
                          className="px-2.5 py-1 rounded-lg bg-blue-500/15 hover:bg-blue-500/25 text-blue-200 border border-blue-500/30 text-[11px] font-bold cursor-pointer"
                        >
                          ব্যাংক অ্যাকাউন্ট
                        </button>
                      </div>

                      <div>
                        <label className="block text-zinc-300 font-semibold mb-1">
                          পেমেন্ট অ্যাকাউন্ট ও বিবরণ:
                        </label>
                        <textarea
                          rows={3}
                          value={data.paymentDetailsText}
                          onChange={(e) => updateField('paymentDetailsText', e.target.value)}
                          className="w-full bg-[#0d0d1a] border border-white/15 rounded-xl px-3 py-2 text-white focus:border-cyan-400 outline-none resize-y"
                        />
                      </div>

                      <div>
                        <label className="block text-zinc-300 font-semibold mb-1">পেমেন্ট অবস্থা:</label>
                        <select
                          value={data.paymentStatus}
                          onChange={(e) =>
                            updateField('paymentStatus', e.target.value as PaymentStatus)
                          }
                          className="w-full bg-[#0d0d1a] border border-white/15 rounded-xl px-3 py-2 text-white focus:border-cyan-400 outline-none"
                        >
                          <option value="পরিশোধিত">পরিশোধিত</option>
                          <option value="আংশিক পরিশোধিত">আংশিক পরিশোধিত</option>
                          <option value="বকেয়া">বকেয়া</option>
                          <option value="উল্লেখ নেই">উল্লেখ নেই</option>
                        </select>
                      </div>

                      <div className="pt-1 space-y-2 border-t border-white/10">
                        <label className="flex items-center gap-2 cursor-pointer font-semibold text-zinc-200">
                          <input
                            type="checkbox"
                            checked={data.showQrCode}
                            onChange={(e) => updateField('showQrCode', e.target.checked)}
                            className="w-4 h-4 accent-[#F3D574] cursor-pointer"
                          />
                          <span>মাঝামাঝি QR কোড দেখান</span>
                        </label>

                        {data.showQrCode && (
                          <input
                            type="text"
                            value={data.customQrText}
                            onChange={(e) => updateField('customQrText', e.target.value)}
                            placeholder="কাস্টম QR টেক্সট/লিংক (খালি রাখলে বিলের তথ্য অটো-এনকোড হবে)..."
                            className="w-full bg-[#0d0d1a] border border-white/15 rounded-xl px-3 py-2 text-white focus:border-cyan-400 outline-none"
                          />
                        )}
                      </div>
                    </div>

                    {/* স্বাক্ষরকারীর তথ্য ও ফুটার */}
                    <div className="bg-[#161628] border border-white/10 rounded-xl p-3 space-y-2.5">
                      <div className="font-extrabold text-amber-300 border-b border-white/10 pb-1.5">
                        স্বাক্ষরকারীর তথ্য ও ফুটার
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div>
                          <label className="block text-zinc-300 font-semibold mb-1">
                            স্বাক্ষরকারীর নাম:
                          </label>
                          <input
                            type="text"
                            value={data.signerName}
                            onChange={(e) => updateField('signerName', e.target.value)}
                            className="w-full bg-[#0d0d1a] border border-white/15 rounded-xl px-3 py-2 text-white focus:border-amber-400 outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-zinc-300 font-semibold mb-1">পদবি:</label>
                          <input
                            type="text"
                            value={data.signerTitle}
                            onChange={(e) => updateField('signerTitle', e.target.value)}
                            className="w-full bg-[#0d0d1a] border border-white/15 rounded-xl px-3 py-2 text-white focus:border-amber-400 outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-zinc-300 font-semibold mb-1">
                            প্রতিষ্ঠানের নাম (১ম লাইন):
                          </label>
                          <input
                            type="text"
                            value={data.signerCompany}
                            onChange={(e) => updateField('signerCompany', e.target.value)}
                            className="w-full bg-[#0d0d1a] border border-white/15 rounded-xl px-3 py-2 text-white focus:border-amber-400 outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-zinc-300 font-semibold mb-1">
                            মোবাইল নং (অপশনাল, ২য় লাইন):
                          </label>
                          <input
                            type="text"
                            value={data.signerPhone}
                            onChange={(e) => updateField('signerPhone', e.target.value)}
                            className="w-full bg-[#0d0d1a] border border-white/15 rounded-xl px-3 py-2 text-white tabular-nums focus:border-amber-400 outline-none"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-zinc-300 font-semibold mb-1">ফুটার বার্তা:</label>
                        <input
                          type="text"
                          value={data.footerText}
                          onChange={(e) => updateField('footerText', e.target.value)}
                          placeholder="ফুটারে যে বার্তা দেখাতে চান..."
                          className="w-full bg-[#0d0d1a] border border-white/15 rounded-xl px-3 py-2 text-white focus:border-amber-400 outline-none"
                        />
                      </div>
                    </div>
                  </>
                )}

                {/* ---------------- SUB-TAB 3: লোগো ও স্বাক্ষর ---------------- */}
                {editorTab === 'media' && (
                  <div className="space-y-3">
                    {/* 1. Logo */}
                    <div className="bg-[#161628] border border-white/10 rounded-xl p-3 space-y-2.5">
                      <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-1.5">
                        <span className="font-extrabold text-cyan-300">
                          ১) প্রতিষ্ঠানের লোগো (উপরে ডান পাশে)
                        </span>
                        <button
                          type="button"
                          onClick={() => logoFileInputRef.current?.click()}
                          className="px-2.5 py-1 rounded-lg bg-cyan-500/20 hover:bg-cyan-500 text-cyan-200 hover:text-black border border-cyan-500/40 text-[11px] font-bold cursor-pointer"
                        >
                          আপলোড
                        </button>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={data.logoUrl.startsWith('data:') ? 'আপলোডকৃত লোগো (Data URI)' : data.logoUrl}
                          onChange={(e) => updateField('logoUrl', e.target.value)}
                          readOnly={data.logoUrl.startsWith('data:')}
                          placeholder="Google Drive / ইমেজ URL..."
                          className="flex-1 bg-[#0d0d1a] border border-white/15 rounded-xl px-2.5 py-2 text-white text-[11px] outline-none"
                        />
                        {data.logoUrl && (
                          <button
                            type="button"
                            onClick={() => updateField('logoUrl', '')}
                            className="px-2.5 py-2 rounded-xl bg-red-500/20 hover:bg-red-500 text-red-300 hover:text-white cursor-pointer"
                          >
                            <i className="fa-solid fa-trash text-[11px]"></i>
                          </button>
                        )}
                      </div>
                      <div className="grid grid-cols-3 gap-2 bg-[#0d0d1a] p-2 rounded-xl border border-white/10">
                        <div>
                          <div className="text-[10px] text-zinc-400">ডানে-বামে ({toBanglaDigits(data.logoOffsetX)})</div>
                          <input
                            type="range"
                            min={-60}
                            max={60}
                            value={data.logoOffsetX}
                            onChange={(e) => updateField('logoOffsetX', Number(e.target.value))}
                            className="w-full accent-cyan-400"
                          />
                        </div>
                        <div>
                          <div className="text-[10px] text-zinc-400">উপরে-নিচে ({toBanglaDigits(data.logoOffsetY)})</div>
                          <input
                            type="range"
                            min={-40}
                            max={40}
                            value={data.logoOffsetY}
                            onChange={(e) => updateField('logoOffsetY', Number(e.target.value))}
                            className="w-full accent-cyan-400"
                          />
                        </div>
                        <div>
                          <div className="text-[10px] text-zinc-400">জুম ({toBanglaDigits(data.logoZoom)}%)</div>
                          <input
                            type="range"
                            min={40}
                            max={200}
                            value={data.logoZoom}
                            onChange={(e) => updateField('logoZoom', Number(e.target.value))}
                            className="w-full accent-cyan-400"
                          />
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setData((p) => ({ ...p, logoOffsetX: 0, logoOffsetY: 0, logoZoom: 100 }))
                        }
                        className="text-[11px] text-cyan-300 hover:underline cursor-pointer"
                      >
                        লোগো অবস্থান রিসেট
                      </button>
                    </div>

                    {/* 2. Signature */}
                    <div className="bg-[#161628] border border-white/10 rounded-xl p-3 space-y-2.5">
                      <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-1.5">
                        <span className="font-extrabold text-purple-300">
                          ২) স্বাক্ষরের ছবি (নিচে ডান পাশে)
                        </span>
                        <button
                          type="button"
                          onClick={() => signatureFileInputRef.current?.click()}
                          className="px-2.5 py-1 rounded-lg bg-purple-500/20 hover:bg-purple-500 text-purple-200 hover:text-white border border-purple-500/40 text-[11px] font-bold cursor-pointer"
                        >
                          আপলোড
                        </button>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={
                            data.signatureUrl.startsWith('data:')
                              ? 'আপলোডকৃত স্বাক্ষর (Data URI)'
                              : data.signatureUrl
                          }
                          onChange={(e) => updateField('signatureUrl', e.target.value)}
                          readOnly={data.signatureUrl.startsWith('data:')}
                          placeholder="Google Drive / ইমেজ URL..."
                          className="flex-1 bg-[#0d0d1a] border border-white/15 rounded-xl px-2.5 py-2 text-white text-[11px] outline-none"
                        />
                        {data.signatureUrl && (
                          <button
                            type="button"
                            onClick={() => updateField('signatureUrl', '')}
                            className="px-2.5 py-2 rounded-xl bg-red-500/20 hover:bg-red-500 text-red-300 hover:text-white cursor-pointer"
                          >
                            <i className="fa-solid fa-trash text-[11px]"></i>
                          </button>
                        )}
                      </div>
                      <div className="grid grid-cols-3 gap-2 bg-[#0d0d1a] p-2 rounded-xl border border-white/10">
                        <div>
                          <div className="text-[10px] text-zinc-400">ডানে-বামে ({toBanglaDigits(data.signatureOffsetX)})</div>
                          <input
                            type="range"
                            min={-80}
                            max={80}
                            value={data.signatureOffsetX}
                            onChange={(e) => updateField('signatureOffsetX', Number(e.target.value))}
                            className="w-full accent-purple-400"
                          />
                        </div>
                        <div>
                          <div className="text-[10px] text-zinc-400">উপরে-নিচে ({toBanglaDigits(data.signatureOffsetY)})</div>
                          <input
                            type="range"
                            min={-40}
                            max={40}
                            value={data.signatureOffsetY}
                            onChange={(e) => updateField('signatureOffsetY', Number(e.target.value))}
                            className="w-full accent-purple-400"
                          />
                        </div>
                        <div>
                          <div className="text-[10px] text-zinc-400">জুম ({toBanglaDigits(data.signatureZoom)}%)</div>
                          <input
                            type="range"
                            min={40}
                            max={220}
                            value={data.signatureZoom}
                            onChange={(e) => updateField('signatureZoom', Number(e.target.value))}
                            className="w-full accent-purple-400"
                          />
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setData((p) => ({
                            ...p,
                            signatureOffsetX: 0,
                            signatureOffsetY: 0,
                            signatureZoom: 100,
                          }))
                        }
                        className="text-[11px] text-purple-300 hover:underline cursor-pointer"
                      >
                        স্বাক্ষর অবস্থান রিসেট
                      </button>
                    </div>

                    {/* 3. Watermark */}
                    <div className="bg-[#161628] border border-white/10 rounded-xl p-3 space-y-2.5">
                      <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-1.5">
                        <span className="font-extrabold text-amber-300">৩) মাঝখানের ওয়াটারমার্ক ছবি</span>
                        <button
                          type="button"
                          onClick={() => watermarkFileInputRef.current?.click()}
                          className="px-2.5 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500 text-amber-200 hover:text-black border border-amber-500/40 text-[11px] font-bold cursor-pointer"
                        >
                          আপলোড
                        </button>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={
                            data.watermarkUrl.startsWith('data:')
                              ? 'আপলোডকৃত ওয়াটারমার্ক (Data URI)'
                              : data.watermarkUrl
                          }
                          onChange={(e) => updateField('watermarkUrl', e.target.value)}
                          readOnly={data.watermarkUrl.startsWith('data:')}
                          placeholder="Google Drive / ইমেজ URL..."
                          className="flex-1 bg-[#0d0d1a] border border-white/15 rounded-xl px-2.5 py-2 text-white text-[11px] outline-none"
                        />
                        {data.watermarkUrl && (
                          <button
                            type="button"
                            onClick={() => updateField('watermarkUrl', '')}
                            className="px-2.5 py-2 rounded-xl bg-red-500/20 hover:bg-red-500 text-red-300 hover:text-white cursor-pointer"
                          >
                            <i className="fa-solid fa-trash text-[11px]"></i>
                          </button>
                        )}
                      </div>
                      <div className="grid grid-cols-2 gap-2 bg-[#0d0d1a] p-2 rounded-xl border border-white/10">
                        <div>
                          <div className="text-[10px] text-zinc-400">ডানে-বামে ({toBanglaDigits(data.watermarkOffsetX)})</div>
                          <input
                            type="range"
                            min={-150}
                            max={150}
                            value={data.watermarkOffsetX}
                            onChange={(e) => updateField('watermarkOffsetX', Number(e.target.value))}
                            className="w-full accent-amber-400"
                          />
                        </div>
                        <div>
                          <div className="text-[10px] text-zinc-400">উপরে-নিচে ({toBanglaDigits(data.watermarkOffsetY)})</div>
                          <input
                            type="range"
                            min={-150}
                            max={150}
                            value={data.watermarkOffsetY}
                            onChange={(e) => updateField('watermarkOffsetY', Number(e.target.value))}
                            className="w-full accent-amber-400"
                          />
                        </div>
                        <div>
                          <div className="text-[10px] text-zinc-400">জুম ({toBanglaDigits(data.watermarkScale)}%)</div>
                          <input
                            type="range"
                            min={25}
                            max={150}
                            value={data.watermarkScale}
                            onChange={(e) => updateField('watermarkScale', Number(e.target.value))}
                            className="w-full accent-amber-400"
                          />
                        </div>
                        <div>
                          <div className="text-[10px] text-zinc-400">স্বচ্ছতা ({toBanglaDigits(data.watermarkOpacity)}%)</div>
                          <input
                            type="range"
                            min={2}
                            max={50}
                            value={data.watermarkOpacity}
                            onChange={(e) => updateField('watermarkOpacity', Number(e.target.value))}
                            className="w-full accent-amber-400"
                          />
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setData((p) => ({
                            ...p,
                            watermarkOffsetX: 0,
                            watermarkOffsetY: 0,
                            watermarkScale: 58,
                            watermarkOpacity: 10,
                          }))
                        }
                        className="text-[11px] text-amber-300 hover:underline cursor-pointer"
                      >
                        ওয়াটারমার্ক অবস্থান রিসেট
                      </button>
                    </div>
                  </div>
                )}

                {/* ---------------- SUB-TAB 4: রঙ ও থিম ---------------- */}
                {editorTab === 'theme' && (
                  <div className="space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {BILL_COLOR_THEMES.map((theme) => {
                        const active =
                          data.pageBgColor.toLowerCase() === theme.pageBgColor.toLowerCase() &&
                          data.borderColor.toLowerCase() === theme.borderColor.toLowerCase();
                        return (
                          <button
                            key={theme.id}
                            type="button"
                            onClick={() => {
                              setData((p) => ({
                                ...p,
                                pageBgColor: theme.pageBgColor,
                                borderColor: theme.borderColor,
                                tableHeaderBg: theme.tableHeaderBg,
                                tableHeaderText: theme.tableHeaderText,
                                footerBg: theme.footerBg,
                                footerTextColor: theme.footerTextColor,
                              }));
                              setStatusMessage(`"${theme.name}" থিম চালু হয়েছে`);
                            }}
                            className={`p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                              active
                                ? 'bg-[#20203a] border-[#F3D574]'
                                : 'bg-[#161628] border-white/10 hover:border-white/25'
                            }`}
                          >
                            <div className="flex items-center gap-1.5 mb-1">
                              <span
                                className="w-3.5 h-3.5 rounded-full border border-white/25"
                                style={{ backgroundColor: theme.pageBgColor }}
                              />
                              <span
                                className="w-3.5 h-3.5 rounded-full border border-white/25"
                                style={{ backgroundColor: theme.borderColor }}
                              />
                              <span
                                className="w-3.5 h-3.5 rounded-full border border-white/25"
                                style={{ backgroundColor: theme.tableHeaderBg }}
                              />
                            </div>
                            <div className="font-extrabold text-white text-[11px]">{theme.name}</div>
                            <div className="text-[10px] text-zinc-400">{theme.subtitle}</div>
                          </button>
                        );
                      })}
                    </div>

                    <div className="grid grid-cols-2 gap-2.5 bg-[#161628] border border-white/10 rounded-xl p-3">
                      {[
                        { key: 'pageBgColor' as const, label: 'পেজ ব্যাকগ্রাউন্ড' },
                        { key: 'borderColor' as const, label: 'বর্ডার কালার' },
                        { key: 'tableHeaderBg' as const, label: 'টেবিল-হেডার কালার' },
                        { key: 'tableHeaderText' as const, label: 'টেবিল-হেডার লেখা' },
                        { key: 'footerBg' as const, label: 'ফুটার ব্যাকগ্রাউন্ড' },
                        { key: 'footerTextColor' as const, label: 'ফুটার লেখা কালার' },
                      ].map((picker) => (
                        <div key={picker.key} className="space-y-1">
                          <label className="block text-[11px] font-semibold text-zinc-300">
                            {picker.label}
                          </label>
                          <div className="flex items-center gap-1.5">
                            <input
                              type="color"
                              value={data[picker.key]}
                              onChange={(e) => updateField(picker.key, e.target.value)}
                              className="w-8 h-8 rounded-lg border border-white/20 bg-transparent cursor-pointer"
                            />
                            <input
                              type="text"
                              value={data[picker.key]}
                              onChange={(e) => updateField(picker.key, e.target.value)}
                              className="flex-1 min-w-0 bg-[#0d0d1a] border border-white/15 rounded-lg px-2 py-1 text-white font-mono text-[11px] outline-none"
                            />
                          </div>
                        </div>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={handleSaveBrandAsDefault}
                      className="w-full py-2.5 px-3 rounded-xl bg-[#F3D574]/15 hover:bg-[#F3D574] text-[#F3D574] hover:text-[#111120] border border-[#F3D574]/40 font-extrabold text-xs transition-colors cursor-pointer"
                    >
                      বর্তমান লোগো, স্বাক্ষর ও রঙ ডিফল্ট হিসেবে সেভ করুন
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* RIGHT 7 COLUMNS: LIVE A4 INVOICE PREVIEW + DOWNLOAD BAR */}
          <div className="xl:col-span-7 space-y-3">
            <div className="bg-[#111120] border border-white/10 rounded-2xl p-3 sm:p-4 space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-xs sm:text-sm font-extrabold text-[#F3D574] flex items-center gap-2">
                  <i className="fa-solid fa-file-invoice"></i>
                  <span>লাইভ ইনভয়েস প্রিভিউ (A4)</span>
                </span>
                <span className="text-[11px] font-bold text-cyan-300 tabular-nums">
                  প্রিভিউ স্কেল: {toBanglaDigits(Math.round(previewScale * 100))}%
                </span>
              </div>

              <div ref={previewContainerRef} className="w-full overflow-hidden flex justify-center py-1">
                <div
                  style={{
                    width: `${Math.round(INVOICE_WIDTH * previewScale)}px`,
                    height: `${Math.round(sheetMeasuredHeight * previewScale)}px`,
                    position: 'relative',
                    flexShrink: 0,
                  }}
                >
                  <div
                    ref={previewInnerRef}
                    style={{
                      width: `${INVOICE_WIDTH}px`,
                      transform: `scale(${previewScale})`,
                      transformOrigin: 'top left',
                      boxShadow: '0 22px 55px rgba(0, 0, 0, 0.5)',
                      borderRadius: '8px',
                    }}
                  >
                    <InvoiceSheetCanvas
                      data={data}
                      qrDataUrl={qrDataUrl}
                      resolvedLogoSrc={resolvedImages.logo}
                      resolvedSignatureSrc={resolvedImages.signature}
                      resolvedWatermarkSrc={resolvedImages.watermark}
                      onImageError={handleImageSlotError}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* ডাউনলোড ও প্রিন্ট অপশন বার (৪টি বাটন) */}
            <div className="bg-[#111120] border border-white/10 rounded-2xl p-3.5 space-y-2.5">
              <div className="text-xs font-extrabold text-zinc-300">ডাউনলোড ও প্রিন্ট অপশন</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                <button
                  type="button"
                  disabled={isExportingPng || isExportingPdfMode !== null}
                  onClick={handleDownloadPng}
                  className="bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-[#041f18] font-extrabold px-3 py-2.5 rounded-xl text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <i className={`fa-solid ${isExportingPng ? 'fa-spinner fa-spin' : 'fa-image'}`}></i>
                  <span>PNG ইমেজ ডাউনলোড</span>
                </button>

                <button
                  type="button"
                  disabled={isExportingPng || isExportingPdfMode !== null}
                  onClick={() => handleDownloadPdf('portrait')}
                  className="bg-indigo-500 hover:bg-indigo-400 disabled:opacity-60 text-white font-extrabold px-3 py-2.5 rounded-xl text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <i
                    className={`fa-solid ${
                      isExportingPdfMode === 'portrait' ? 'fa-spinner fa-spin' : 'fa-file-pdf'
                    }`}
                  ></i>
                  <span>A4 লম্বালম্বি (১টি) PDF</span>
                </button>

                <button
                  type="button"
                  disabled={isExportingPng || isExportingPdfMode !== null}
                  onClick={() => handleDownloadPdf('landscape')}
                  className="bg-cyan-500 hover:bg-cyan-400 disabled:opacity-60 text-[#041a24] font-extrabold px-3 py-2.5 rounded-xl text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <i
                    className={`fa-solid ${
                      isExportingPdfMode === 'landscape' ? 'fa-spinner fa-spin' : 'fa-copy'
                    }`}
                  ></i>
                  <span>A4 ল্যান্ডস্কেপ (পাশাপাশি ২টি) PDF</span>
                </button>

                <button
                  type="button"
                  onClick={handleExportJsonBackup}
                  className="bg-[#1b1b32] hover:bg-[#252544] border border-[#F3D574]/35 text-[#F3D574] font-extrabold px-3 py-2.5 rounded-xl text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <i className="fa-solid fa-database"></i>
                  <span>ডাটাবেস ব্যাকআপ</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* ৩. "সংরক্ষিত বিল" পেজ                                          */}
      {/* ============================================================== */}
      {page === 'saved' && (
        <div className="bg-[#111120] border border-white/10 rounded-2xl p-4 space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 flex-1">
              <div className="relative flex-1 min-w-[200px] max-w-sm">
                <i className="fa-solid fa-magnifying-glass text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 text-xs"></i>
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="বিল নং, নাম, মোবাইল বা বিবরণ খুঁজুন..."
                  className="w-full bg-[#0d0d1a] border border-white/15 rounded-xl pl-8 pr-3 py-2 text-xs text-white outline-none focus:border-[#F3D574]"
                />
              </div>

              <div className="flex items-center gap-1.5 flex-wrap">
                {(['সকল', 'পরিশোধিত', 'আংশিক পরিশোধিত', 'বকেয়া'] as const).map((status) => (
                  <button
                    key={status}
                    type="button"
                    onClick={() => setStatusFilter(status)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer ${
                      statusFilter === status
                        ? 'bg-[#F3D574] text-[#111120] border-[#F3D574]'
                        : 'bg-[#0d0d1a] text-zinc-300 border-white/10 hover:border-white/25'
                    }`}
                  >
                    {status === 'আংশিক পরিশোধিত' ? 'আংশিক' : status}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleExportCsv}
                className="px-3 py-2 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/35 text-xs font-bold cursor-pointer"
              >
                CSV এক্সপোর্ট
              </button>
              <button
                type="button"
                onClick={handleExportJsonBackup}
                className="px-3 py-2 rounded-xl bg-[#F3D574]/15 hover:bg-[#F3D574]/25 text-[#F3D574] border border-[#F3D574]/35 text-xs font-bold cursor-pointer"
              >
                JSON এক্সপোর্ট
              </button>
            </div>
          </div>

          {filteredSavedBills.length === 0 ? (
            <div className="py-12 text-center border border-dashed border-white/10 rounded-xl space-y-2">
              <p className="text-sm font-bold text-zinc-300">কোনো সংরক্ষিত বিল পাওয়া যায়নি</p>
              <p className="text-xs text-zinc-500">
                &ldquo;বিল তৈরি&rdquo; ট্যাব থেকে বিল লিখে &ldquo;বিল সংরক্ষণ করুন&rdquo; বাটনে ক্লিক করলে এখানে দেখাবে।
              </p>
              <button
                type="button"
                onClick={() => setPage('builder')}
                className="mt-2 px-4 py-2 rounded-xl bg-[#F3D574] text-[#111120] font-extrabold text-xs cursor-pointer"
              >
                বিল তৈরি করুন
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-white/10 text-zinc-400">
                    <th className="py-2.5 px-3 font-bold">বিল নং</th>
                    <th className="py-2.5 px-3 font-bold">তারিখ</th>
                    <th className="py-2.5 px-3 font-bold">ক্লায়েন্ট</th>
                    <th className="py-2.5 px-3 font-bold text-right">মোট (৳)</th>
                    <th className="py-2.5 px-3 font-bold">অবস্থা</th>
                    <th className="py-2.5 px-3 font-bold text-right">অ্যাকশন</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredSavedBills.map((bill) => (
                    <tr
                      key={bill.id}
                      className="border-b border-white/5 hover:bg-white/5 transition-colors"
                    >
                      <td className="py-2.5 px-3 font-bold text-[#F3D574] tabular-nums">
                        {toBanglaDigits(bill.billNo)}
                      </td>
                      <td className="py-2.5 px-3 text-zinc-300 tabular-nums">
                        {formatBanglaSlashDate(bill.billDate)}
                      </td>
                      <td className="py-2.5 px-3 font-semibold text-white">
                        {bill.clientName}
                      </td>
                      <td className="py-2.5 px-3 text-right font-extrabold text-emerald-300 tabular-nums">
                        ৳{formatBanglaCurrencyNumber(String(bill.totalAmount))}
                      </td>
                      <td className="py-2.5 px-3 text-zinc-200">{bill.paymentStatus}</td>
                      <td className="py-2.5 px-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleOpenSavedBill(bill)}
                            className="px-2.5 py-1 rounded-lg bg-cyan-500/20 hover:bg-cyan-500 hover:text-black text-cyan-200 font-bold cursor-pointer"
                          >
                            খুলুন
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDuplicateSavedBill(bill)}
                            className="px-2.5 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500 hover:text-black text-amber-200 font-bold cursor-pointer"
                          >
                            ডুপ্লিকেট
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeleteSavedBill(bill.id)}
                            className="px-2.5 py-1 rounded-lg bg-red-500/20 hover:bg-red-500 text-red-200 hover:text-white font-bold cursor-pointer"
                          >
                            মুছুন
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ============================================================== */}
      {/* ৩খ. "ডাটাবেস ও সিঙ্ক" পেজ                                     */}
      {/* ============================================================== */}
      {page === 'sync' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 text-xs">
          {/* Card 1: Google Firebase Login / Sync */}
          <div className="bg-[#111120] border border-white/10 rounded-2xl p-4 space-y-3">
            <div className="font-extrabold text-[#F3D574] text-sm flex items-center gap-2">
              <i className="fa-solid fa-cloud"></i>
              <span>Google Firebase ক্লাউড সিঙ্ক</span>
            </div>
            <p className="text-zinc-400 leading-relaxed">
              আপনার গুগল অ্যাকাউন্ট দিয়ে লগইন করলে সর্বোচ্চ ৫টি বিল ক্লাউডে সিঙ্ক ও নিরাপদ রাখতে পারবেন।
            </p>

            {cloudUser ? (
              <div className="space-y-2.5">
                <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 font-bold">
                  সংযুক্ত: {cloudUser.email}
                </div>
                <div className="grid grid-cols-1 gap-2">
                  <button
                    type="button"
                    onClick={handlePushAllToCloud}
                    disabled={isSyncingCloud}
                    className="w-full py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#041f18] font-extrabold cursor-pointer"
                  >
                    সব লোকাল বিল ক্লাউডে আপলোড করুন
                  </button>
                  <button
                    type="button"
                    onClick={handlePullFromCloud}
                    disabled={isSyncingCloud}
                    className="w-full py-2 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-200 border border-cyan-500/35 font-bold cursor-pointer"
                  >
                    ক্লাউড থেকে বিল ডাউনলোড / সিঙ্ক করুন
                  </button>
                  <button
                    type="button"
                    onClick={handleCloudLogout}
                    disabled={isSyncingCloud}
                    className="w-full py-2 rounded-xl bg-white/5 hover:bg-red-500/20 text-zinc-300 hover:text-red-200 border border-white/10 font-bold cursor-pointer"
                  >
                    লগআউট করুন
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={handleCloudLogin}
                disabled={isSyncingCloud}
                className="w-full py-2.5 rounded-xl bg-[#F3D574] hover:brightness-105 text-[#111120] font-extrabold cursor-pointer flex items-center justify-center gap-2"
              >
                <i className="fa-brands fa-google"></i>
                <span>ক্লাউড সিঙ্ক লগইন করুন</span>
              </button>
            )}
          </div>

          {/* Card 2: JSON / CSV Export & Restore */}
          <div className="bg-[#111120] border border-white/10 rounded-2xl p-4 space-y-3">
            <div className="font-extrabold text-cyan-300 text-sm flex items-center gap-2">
              <i className="fa-solid fa-file-export"></i>
              <span>JSON / CSV ব্যাকআপ ও রিস্টোর</span>
            </div>
            <p className="text-zinc-400 leading-relaxed">
              সব সংরক্ষিত বিল ও ব্র্যান্ড সেটিংস JSON বা Excel-উপযোগী CSV ফরম্যাটে ব্যাকআপ নিন এবং প্রয়োজনে রিস্টোর করুন।
            </p>
            <div className="space-y-2">
              <button
                type="button"
                onClick={handleExportJsonBackup}
                className="w-full py-2 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-200 border border-cyan-500/35 font-bold cursor-pointer"
              >
                JSON ব্যাকআপ ডাউনলোড
              </button>
              <button
                type="button"
                onClick={handleExportCsv}
                className="w-full py-2 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 border border-emerald-500/35 font-bold cursor-pointer"
              >
                CSV রিপোর্ট ডাউনলোড
              </button>
              <button
                type="button"
                onClick={() => jsonImportInputRef.current?.click()}
                className="w-full py-2 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 border border-amber-500/35 font-bold cursor-pointer"
              >
                JSON ফাইল থেকে রিস্টোর / ইমপোর্ট
              </button>
            </div>
          </div>

          {/* Card 3: Summary Stats */}
          <div className="bg-[#111120] border border-white/10 rounded-2xl p-4 space-y-3">
            <div className="font-extrabold text-emerald-300 text-sm flex items-center gap-2">
              <i className="fa-solid fa-chart-pie"></i>
              <span>ডাটাবেস ও পরিসংখ্যান সারসংক্ষেপ</span>
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center justify-between p-2.5 rounded-xl bg-[#0d0d1a] border border-white/10">
                <span className="text-zinc-400 font-semibold">মোট সংরক্ষিত বিল</span>
                <span className="text-base font-extrabold text-[#F3D574] tabular-nums">
                  {toBanglaDigits(savedBills.length)}/{toBanglaDigits(MAX_SAVED_BILLS)}টি
                </span>
              </div>

              <div className="flex items-center justify-between p-2.5 rounded-xl bg-[#0d0d1a] border border-white/10">
                <span className="text-zinc-400 font-semibold">সর্বমোট পরিমাণ</span>
                <span className="text-base font-extrabold text-emerald-300 tabular-nums">
                  ৳{formatBanglaCurrencyNumber(String(totalSavedSum))}
                </span>
              </div>

              <div className="flex items-center justify-between p-2.5 rounded-xl bg-[#0d0d1a] border border-white/10">
                <span className="text-zinc-400 font-semibold">ডাটাবেস অবস্থা</span>
                <span
                  className={`font-bold ${
                    adminAuth.currentUser ? 'text-emerald-300' : 'text-amber-300'
                  }`}
                >
                  {adminAuth.currentUser ? 'ক্লাউড + লোকাল সক্রিয়' : 'লোকাল স্টোরেজ সক্রিয়'}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

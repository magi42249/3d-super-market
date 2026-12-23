import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Download, ExternalLink } from 'lucide-react';

interface QrCodeCardProps {
  title: string;
  subtitle: string;
  value: string;
  accentHex?: string;
  filename?: string;
  actionLabel?: string;
  onAction?: () => void;
  actionHref?: string;
}

/** Generates a genuine scannable QR code PNG via qrcode with download & open actions */
export const QrCodeCard: React.FC<QrCodeCardProps> = ({
  title,
  subtitle,
  value,
  accentHex = '#155E4B',
  filename = 'smartmart-qr.png',
  actionLabel,
  onAction,
  actionHref,
}) => {
  const [dataUrl, setDataUrl] = useState<string>('');

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(value, {
      width: 360,
      margin: 2,
      color: {
        dark: '#141918',
        light: '#FFFFFF',
      },
      errorCorrectionLevel: 'M',
    })
      .then((url) => {
        if (active) setDataUrl(url);
      })
      .catch(() => {
        if (active) setDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [value]);

  const handleDownload = () => {
    if (!dataUrl) return;
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  return (
    <div className="flex flex-col items-center rounded-2xl border border-black/10 bg-white p-6 text-center shadow-sm">
      <div
        className="mb-3 h-1.5 w-16 rounded-full"
        style={{ backgroundColor: accentHex }}
      />
      <h3 className="text-base font-bold text-[#141918]">{title}</h3>
      <p className="mt-1 max-w-xs text-xs text-[#5A6360]">{subtitle}</p>

      <div className="mt-5 flex h-56 w-56 items-center justify-center rounded-xl border border-black/10 bg-white p-2">
        {dataUrl ? (
          <img
            src={dataUrl}
            alt={`QR code for ${title}`}
            className="h-full w-full object-contain"
          />
        ) : (
          <span className="text-xs text-[#5A6360]">Generating QR...</span>
        )}
      </div>

      <p className="mt-3 max-w-[260px] truncate font-mono text-[10px] text-[#5A6360]">
        {value}
      </p>

      <div className="no-print mt-4 flex w-full flex-col gap-2">
        {actionHref && (
          <a
            href={actionHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg text-xs font-semibold text-white transition-opacity hover:opacity-90"
            style={{ backgroundColor: accentHex }}
          >
            <ExternalLink className="h-3.5 w-3.5" />
            <span>{actionLabel ?? 'Open Link'}</span>
          </a>
        )}
        {!actionHref && onAction && actionLabel && (
          <button
            type="button"
            onClick={onAction}
            className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg text-xs font-semibold text-white transition-opacity hover:opacity-90 cursor-pointer"
            style={{ backgroundColor: accentHex }}
          >
            <ExternalLink className="h-3.5 w-3.5" />
            <span>{actionLabel}</span>
          </button>
        )}
        <button
          type="button"
          onClick={handleDownload}
          disabled={!dataUrl}
          className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg border border-black/12 bg-[#F6F7F5] text-xs font-semibold text-[#141918] hover:bg-[#ECEEEB] disabled:opacity-50 cursor-pointer"
        >
          <Download className="h-3.5 w-3.5" />
          <span>Download QR PNG</span>
        </button>
      </div>
    </div>
  );
};

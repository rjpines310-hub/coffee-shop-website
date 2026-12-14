import { useEffect, useState } from 'react';
import QR from 'qrcode';

export default function QRCode({ value, size = 160, className = '' }: { value: string; size?: number; className?: string }) {
  const [src, setSrc] = useState('');
  useEffect(() => {
    let alive = true;
    QR.toDataURL(value, { width: size * 2, margin: 1, color: { dark: '#171412', light: '#ffffff' } }).then((url) => alive && setSrc(url));
    return () => {
      alive = false;
    };
  }, [value, size]);
  return src ? <img src={src} alt={`QR code for ${value}`} width={size} height={size} className={className} /> : <div style={{ width: size, height: size }} className={`bg-gray-100 ${className}`} />;
}

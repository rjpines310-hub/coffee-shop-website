import { useState } from 'react';
import { CreditCard, Loader2, ShieldCheck, Smartphone } from 'lucide-react';
import { useStore } from '../store';
import type { Order } from '../types';
import { money } from '../lib/pricing';
import { PAYMENT_LABEL } from '../lib/orders';
import { Button, Field, Input, Modal } from './ui';
import QRCode from './QRCode';

/**
 * Simulated payment gateway (stand-in for PayMongo). Verifying marks the order paid
 * and moves it from Pending Payment to Confirmed so the kitchen receives it.
 */
export default function PaymentModal({ order, open, onClose, onPaid }: { order: Order; open: boolean; onClose: () => void; onPaid?: () => void }) {
  const verifyPayment = useStore((s) => s.verifyPayment);
  const [processing, setProcessing] = useState(false);
  const [card, setCard] = useState({ number: '', exp: '', cvc: '' });
  const online = (order.payments ?? []).find((p) => p.method !== 'giftcard');
  const method = online?.method ?? 'card';
  const amount = online?.amount ?? order.total;
  const cardValid = card.number.replace(/\s/g, '').length >= 15 && /^\d{2}\/\d{2}$/.test(card.exp) && card.cvc.length >= 3;

  const pay = () => {
    setProcessing(true);
    setTimeout(() => {
      verifyPayment(order.id, `PM-${Date.now().toString(36).toUpperCase()}`);
      setProcessing(false);
      onPaid?.();
      onClose();
    }, 1200);
  };

  return (
    <Modal open={open} onClose={onClose} title={`Pay with ${PAYMENT_LABEL[method]}`}>
      <div className="text-center mb-5">
        <p className="text-sm text-gray-500">{order.orderNumber}</p>
        <p className="text-3xl font-black text-espresso">{money(amount)}</p>
      </div>

      {method === 'card' ? (
        <div className="space-y-3 mb-5">
          <Field label="Card number">
            <Input inputMode="numeric" autoComplete="cc-number" placeholder="4242 4242 4242 4242" value={card.number} onChange={(e) => setCard({ ...card, number: e.target.value })} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Expiry (MM/YY)">
              <Input autoComplete="cc-exp" placeholder="12/28" value={card.exp} onChange={(e) => setCard({ ...card, exp: e.target.value })} />
            </Field>
            <Field label="CVC">
              <Input inputMode="numeric" autoComplete="cc-csc" placeholder="123" value={card.cvc} onChange={(e) => setCard({ ...card, cvc: e.target.value })} />
            </Field>
          </div>
        </div>
      ) : (
        <div className="flex flex-col items-center gap-3 mb-5">
          <QRCode value={`${method}://pay?ref=${order.orderNumber}&amount=${amount}`} size={180} />
          <p className="text-sm text-gray-600 flex items-center gap-2">
            <Smartphone className="w-4 h-4" /> Scan with your {PAYMENT_LABEL[method]} app, then confirm below.
          </p>
        </div>
      )}

      <Button className="w-full" onClick={pay} disabled={processing || (method === 'card' && !cardValid)}>
        {processing ? <Loader2 className="w-5 h-5 animate-spin" /> : method === 'card' ? <CreditCard className="w-5 h-5" /> : <ShieldCheck className="w-5 h-5" />}
        {processing ? 'Verifying payment…' : method === 'card' ? `Pay ${money(amount)}` : 'I’ve paid — verify'}
      </Button>
      <p className="text-xs text-gray-400 text-center mt-3">Demo gateway — no real charge is made.</p>
    </Modal>
  );
}

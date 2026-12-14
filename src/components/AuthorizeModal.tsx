import { useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { useStore } from '../store';
import type { Employee } from '../types';
import { findAuthorizer } from '../lib/auth';
import { Button, Field, Input, Modal, Textarea } from './ui';

/** Manager PIN + reason, required for voids and refunds. */
export default function AuthorizeModal({
  open,
  title,
  onClose,
  onAuthorized,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  onAuthorized: (by: Employee, reason: string) => void;
}) {
  const { employees, settings } = useStore();
  const [pin, setPin] = useState('');
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reason.trim()) return setError('Please give a reason');
    const by = findAuthorizer(employees, pin, settings);
    if (!by) return setError('PIN not recognised or not allowed to authorise refunds');
    onAuthorized(by, reason.trim());
    setPin('');
    setReason('');
    setError('');
  };

  return (
    <Modal open={open} onClose={onClose} title={title}>
      <form onSubmit={submit} className="space-y-4">
        <p className="text-sm text-gray-600 flex items-center gap-2"><ShieldCheck className="w-4 h-4 text-caramel" /> A manager, admin or owner must approve this.</p>
        <Field label="Reason"><Textarea rows={2} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Wrong order, customer changed mind" /></Field>
        <Field label="Manager PIN"><Input type="password" inputMode="numeric" maxLength={4} value={pin} onChange={(e) => setPin(e.target.value)} autoComplete="off" /></Field>
        {error && <p className="text-sm text-red-600">{error}</p>}
        <Button type="submit" variant="danger" className="w-full">Authorise</Button>
      </form>
    </Modal>
  );
}

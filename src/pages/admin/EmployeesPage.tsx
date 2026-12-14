import { useState } from 'react';
import { addDays, differenceInMinutes, format, startOfWeek, isSameDay, subDays } from 'date-fns';
import { Plus, Pencil, Trash2, Check } from 'lucide-react';
import { toast } from 'sonner';
import { useStore, useCurrentUser } from '../../store';
import type { Employee, Permission, Role } from '../../types';
import { ALL_PERMISSIONS, DEFAULT_ROLE_PERMISSIONS, ROLE_LABEL } from '../../data/defaults';
import { money } from '../../lib/pricing';
import { isSale } from '../../lib/orders';
import { Badge, Button, Field, Input, Modal, PageHeader, Select, Table, Tabs, Toggle } from '../../components/ui';

const ROLES = Object.keys(ROLE_LABEL) as Role[];
const PERM_LABEL: Record<Permission, string> = {
  dashboard: 'Dashboard', orders: 'Orders', menu: 'Menu', inventory: 'Inventory', suppliers: 'Suppliers', promotions: 'Promotions',
  customers: 'Customers', employees: 'Employees', branches: 'Branches', reports: 'Reports', expenses: 'Expenses', tables: 'Tables',
  settings: 'Settings', pos: 'POS', kds: 'Kitchen display', refunds: 'Approve voids/refunds',
};

function EmployeeEditor({ employee, onClose }: { employee: Employee; onClose: () => void }) {
  const { upsert, employees, branches, logActivity } = useStore();
  const me = useCurrentUser();
  const [e, setE] = useState(employee);
  const save = () => {
    if (!e.firstName.trim() || !e.lastName.trim()) return toast.error('Name is required');
    if (!/^\d{4}$/.test(e.pin)) return toast.error('PIN must be 4 digits');
    if (employees.some((x) => x.id !== e.id && x.pin === e.pin)) return toast.error('That PIN is already used');
    if (e.role === 'owner' && me?.role !== 'owner') return toast.error('Only the owner can assign the Owner role');
    upsert('employees', e);
    logActivity(`${employee.firstName ? 'Updated' : 'Added'} employee ${e.firstName} ${e.lastName}`);
    toast.success('Employee saved');
    onClose();
  };
  const set = (k: keyof Employee) => (ev: React.ChangeEvent<HTMLInputElement>) => setE({ ...e, [k]: ev.target.value });
  return (
    <Modal open onClose={onClose} title={employee.firstName ? `Edit ${employee.firstName}` : 'New employee'}>
      <div className="grid grid-cols-2 gap-3">
        <Field label="First name"><Input value={e.firstName} onChange={set('firstName')} /></Field>
        <Field label="Last name"><Input value={e.lastName} onChange={set('lastName')} /></Field>
        <Field label="Email"><Input type="email" value={e.email} onChange={set('email')} /></Field>
        <Field label="Phone"><Input value={e.phone} onChange={set('phone')} /></Field>
        <Field label="Role">
          <Select value={e.role} onChange={(ev) => setE({ ...e, role: ev.target.value as Role })}>
            {ROLES.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
          </Select>
        </Field>
        <Field label="Branch">
          <Select value={e.branchId ?? ''} onChange={(ev) => setE({ ...e, branchId: ev.target.value })}>
            {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </Select>
        </Field>
        <Field label="4-digit PIN"><Input inputMode="numeric" maxLength={4} value={e.pin} onChange={set('pin')} /></Field>
        <Field label="Hourly rate (₱)"><Input type="number" min={0} value={e.hourlyRate ?? 0} onChange={(ev) => setE({ ...e, hourlyRate: Number(ev.target.value) })} /></Field>
        <label className="flex items-center gap-2 text-sm col-span-2"><Toggle label="Active" on={e.active} onChange={(v) => setE({ ...e, active: v })} /> Active (can sign in)</label>
      </div>
      <Button className="w-full mt-5" onClick={save}>Save</Button>
    </Modal>
  );
}

function Attendance() {
  const { attendance, employees, clockOut } = useStore();
  const [who, setWho] = useState('all');
  const name = (id: string) => { const e = employees.find((x) => x.id === id); return e ? `${e.firstName} ${e.lastName}` : id; };
  const list = attendance.filter((a) => who === 'all' || a.employeeId === who).slice(0, 200);
  const onShift = attendance.filter((a) => !a.timeOut);
  const weekHours = (id: string) =>
    attendance.filter((a) => a.employeeId === id && new Date(a.timeIn) > subDays(new Date(), 7))
      .reduce((s, a) => s + differenceInMinutes(a.timeOut ? new Date(a.timeOut) : new Date(), new Date(a.timeIn)), 0) / 60;

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl shadow-sm p-4">
        <p className="font-semibold mb-2">On shift now ({onShift.length})</p>
        <div className="flex flex-wrap gap-2">
          {onShift.length === 0 ? <span className="text-gray-500 text-sm">Nobody is timed in.</span> : onShift.map((a) => (
            <span key={a.id} className="flex items-center gap-2 bg-green-50 text-green-800 rounded-full pl-3 pr-1 py-1 text-sm">
              {name(a.employeeId)} · since {format(new Date(a.timeIn), 'h:mm a')}
              <button onClick={() => clockOut(a.employeeId)} className="bg-white rounded-full px-2 py-0.5 text-xs">Time out</button>
            </span>
          ))}
        </div>
      </div>
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {employees.filter((e) => e.active && e.role !== 'owner').map((e) => (
          <div key={e.id} className="bg-white rounded-2xl shadow-sm p-4">
            <p className="font-semibold">{e.firstName} {e.lastName}</p>
            <p className="text-2xl font-bold text-espresso">{weekHours(e.id).toFixed(1)}h</p>
            <p className="text-xs text-gray-500">last 7 days · est. {money(weekHours(e.id) * (e.hourlyRate ?? 0))}</p>
          </div>
        ))}
      </div>
      <Select value={who} onChange={(e) => setWho(e.target.value)} className="!w-60">
        <option value="all">All employees</option>
        {employees.map((e) => <option key={e.id} value={e.id}>{e.firstName} {e.lastName}</option>)}
      </Select>
      <Table head={['Employee', 'Date', 'Time in', 'Time out', 'Hours']}>
        {list.map((a) => (
          <tr key={a.id}>
            <td>{name(a.employeeId)}</td>
            <td>{format(new Date(a.timeIn), 'EEE, MMM d')}</td>
            <td>{format(new Date(a.timeIn), 'h:mm a')}</td>
            <td>{a.timeOut ? format(new Date(a.timeOut), 'h:mm a') : <Badge className="bg-green-100 text-green-800">On shift</Badge>}</td>
            <td>{(differenceInMinutes(a.timeOut ? new Date(a.timeOut) : new Date(), new Date(a.timeIn)) / 60).toFixed(1)}</td>
          </tr>
        ))}
      </Table>
    </div>
  );
}

function Shifts() {
  const { shifts, employees, upsert, remove } = useStore();
  const [weekStart, setWeekStart] = useState(() => startOfWeek(new Date(), { weekStartsOn: 1 }));
  const [adding, setAdding] = useState<{ date: string; employeeId: string; start: string; end: string } | null>(null);
  const days = Array.from({ length: 7 }, (_, k) => addDays(weekStart, k));
  const staff = employees.filter((e) => e.active && e.role !== 'owner');

  return (
    <div>
      <div className="flex items-center gap-2 mb-4">
        <Button size="sm" variant="outline" onClick={() => setWeekStart(addDays(weekStart, -7))}>← Prev</Button>
        <p className="font-semibold">Week of {format(weekStart, 'MMM d, yyyy')}</p>
        <Button size="sm" variant="outline" onClick={() => setWeekStart(addDays(weekStart, 7))}>Next →</Button>
      </div>
      <div className="overflow-x-auto bg-white rounded-2xl shadow-sm">
        <table className="w-full text-sm min-w-[800px]">
          <thead>
            <tr className="border-b">
              <th className="p-3 text-left font-medium text-gray-500">Employee</th>
              {days.map((d) => <th key={d.toISOString()} className={`p-3 font-medium ${isSameDay(d, new Date()) ? 'text-caramel' : 'text-gray-500'}`}>{format(d, 'EEE d')}</th>)}
            </tr>
          </thead>
          <tbody>
            {staff.map((e) => (
              <tr key={e.id} className="border-b last:border-0">
                <td className="p-3 font-semibold whitespace-nowrap">{e.firstName}<p className="text-xs text-gray-400 font-normal">{ROLE_LABEL[e.role]}</p></td>
                {days.map((d) => {
                  const date = format(d, 'yyyy-MM-dd');
                  const s = shifts.filter((x) => x.employeeId === e.id && x.date === date);
                  return (
                    <td key={date} className="p-1.5 align-top">
                      {s.map((x) => (
                        <button key={x.id} onClick={() => remove('shifts', x.id)} title="Click to remove" className="block w-full mb-1 bg-caramel/15 text-espresso rounded-md px-2 py-1 text-xs hover:bg-red-100">
                          {x.start}–{x.end}
                        </button>
                      ))}
                      <button onClick={() => setAdding({ date, employeeId: e.id, start: '07:00', end: '15:00' })} className="w-full text-gray-300 hover:text-caramel text-xs py-1">+ add</button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {adding && (
        <Modal open onClose={() => setAdding(null)} title={`Shift · ${format(new Date(adding.date), 'EEE, MMM d')}`}>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Start"><Input type="time" value={adding.start} onChange={(e) => setAdding({ ...adding, start: e.target.value })} /></Field>
            <Field label="End"><Input type="time" value={adding.end} onChange={(e) => setAdding({ ...adding, end: e.target.value })} /></Field>
          </div>
          <div className="flex gap-2 mt-4">
            {[['07:00', '15:00'], ['10:00', '18:00'], ['14:00', '22:00']].map(([s, e]) => (
              <Button key={s} size="sm" variant="outline" onClick={() => setAdding({ ...adding, start: s, end: e })}>{s}–{e}</Button>
            ))}
          </div>
          <Button className="w-full mt-5" onClick={() => { upsert('shifts', { id: crypto.randomUUID(), ...adding }); setAdding(null); }}>Add shift</Button>
        </Modal>
      )}
    </div>
  );
}

function Performance() {
  const { orders, employees } = useStore();
  const since = subDays(new Date(), 30);
  const rows = employees.map((e) => {
    const sales = orders.filter((o) => o.cashierId === e.id && isSale(o) && new Date(o.createdAt) >= since);
    const total = sales.reduce((s, o) => s + o.total, 0);
    const voids = orders.filter((o) => o.authorizedBy === e.id).length;
    return { e, count: sales.length, total, avg: sales.length ? total / sales.length : 0, voids };
  }).filter((r) => r.count || r.voids).sort((a, b) => b.total - a.total);
  return rows.length === 0 ? (
    <p className="text-center text-gray-500 py-12 bg-white rounded-2xl">No POS sales in the last 30 days.</p>
  ) : (
    <Table head={['Employee', 'Transactions (30d)', 'Sales', 'Avg ticket', 'Voids/refunds approved']}>
      {rows.map((r) => (
        <tr key={r.e.id}>
          <td className="font-semibold">{r.e.firstName} {r.e.lastName}<p className="text-xs text-gray-400 font-normal">{ROLE_LABEL[r.e.role]}</p></td>
          <td>{r.count}</td>
          <td className="font-semibold">{money(r.total)}</td>
          <td>{money(r.avg)}</td>
          <td>{r.voids}</td>
        </tr>
      ))}
    </Table>
  );
}

function Activity() {
  const { activity, employees } = useStore();
  return activity.length === 0 ? <p className="text-center text-gray-500 py-12 bg-white rounded-2xl">No activity yet.</p> : (
    <Table head={['When', 'Who', 'Action']}>
      {activity.slice(0, 300).map((a) => {
        const e = employees.find((x) => x.id === a.employeeId);
        return (
          <tr key={a.id}>
            <td className="whitespace-nowrap">{format(new Date(a.at), 'MMM d, h:mm:ss a')}</td>
            <td>{e ? `${e.firstName} ${e.lastName}` : 'System / customer'}</td>
            <td>{a.action}</td>
          </tr>
        );
      })}
    </Table>
  );
}

function Permissions() {
  const { settings, updateSettings } = useStore();
  const me = useCurrentUser();
  const editable = me?.role === 'owner';
  const perms = settings.rolePermissions;
  const toggle = (role: Role, p: Permission) => {
    if (role === 'owner') return;
    const has = perms[role].includes(p);
    updateSettings({ rolePermissions: { ...perms, [role]: has ? perms[role].filter((x) => x !== p) : [...perms[role], p] } });
  };
  return (
    <div>
      <p className="text-gray-600 mb-4">{editable ? 'Tick what each role can access. The Owner always has full access.' : 'Only the Owner can change permissions.'}</p>
      <div className="bg-white rounded-2xl shadow-sm overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b">
              <th className="p-3 text-left font-medium text-gray-500">Permission</th>
              {ROLES.map((r) => <th key={r} className="p-3 font-medium text-gray-500 whitespace-nowrap">{ROLE_LABEL[r]}</th>)}
            </tr>
          </thead>
          <tbody>
            {ALL_PERMISSIONS.map((p) => (
              <tr key={p} className="border-b last:border-0">
                <td className="p-3">{PERM_LABEL[p]}</td>
                {ROLES.map((r) => {
                  const on = perms[r].includes(p);
                  return (
                    <td key={r} className="p-3 text-center">
                      <button
                        disabled={!editable || r === 'owner'}
                        onClick={() => toggle(r, p)}
                        aria-label={`${ROLE_LABEL[r]} ${PERM_LABEL[p]}`}
                        aria-pressed={on}
                        className={`w-6 h-6 rounded-md border inline-grid place-items-center ${on ? 'bg-caramel border-caramel text-white' : 'border-gray-300'} disabled:opacity-60`}
                      >
                        {on && <Check className="w-4 h-4" />}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {editable && <Button variant="outline" className="mt-4" onClick={() => updateSettings({ rolePermissions: DEFAULT_ROLE_PERMISSIONS })}>Reset to defaults</Button>}
    </div>
  );
}

type Tab = 'staff' | 'attendance' | 'shifts' | 'performance' | 'activity' | 'permissions';

export default function EmployeesPage() {
  const { employees, remove, branches } = useStore();
  const me = useCurrentUser();
  const [tab, setTab] = useState<Tab>('staff');
  const [editing, setEditing] = useState<Employee | null>(null);

  return (
    <div className="p-4 md:p-8">
      <PageHeader
        title="Employees"
        subtitle="Accounts, roles, attendance, schedules and activity."
        actions={tab === 'staff' && <Button onClick={() => setEditing({ id: `e-${Date.now()}`, firstName: '', lastName: '', email: '', phone: '', role: 'cashier', active: true, pin: '', branchId: branches[0]?.id, hourlyRate: 80 })}><Plus className="w-4 h-4" /> New employee</Button>}
      />
      <Tabs<Tab>
        tabs={[
          { id: 'staff', label: 'Staff' },
          { id: 'attendance', label: 'Attendance' },
          { id: 'shifts', label: 'Shift schedule' },
          { id: 'performance', label: 'Sales performance' },
          { id: 'activity', label: 'Activity log' },
          { id: 'permissions', label: 'Permissions' },
        ]}
        value={tab}
        onChange={setTab}
      />
      {tab === 'staff' && (
        <Table head={['Name', 'Role', 'Contact', 'Branch', 'Status', '']}>
          {employees.map((e) => (
            <tr key={e.id}>
              <td className="font-semibold">{e.firstName} {e.lastName}</td>
              <td>{ROLE_LABEL[e.role]}</td>
              <td>{e.email}<p className="text-gray-500">{e.phone}</p></td>
              <td>{branches.find((b) => b.id === e.branchId)?.name ?? '—'}</td>
              <td><Badge className={e.active ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-500'}>{e.active ? 'Active' : 'Inactive'}</Badge></td>
              <td className="text-right whitespace-nowrap">
                {(e.role !== 'owner' || me?.role === 'owner') && <Button size="sm" variant="ghost" onClick={() => setEditing(e)} aria-label={`Edit ${e.firstName}`}><Pencil className="w-4 h-4" /></Button>}
                {e.role !== 'owner' && e.id !== me?.id && (
                  <Button size="sm" variant="ghost" onClick={() => { if (window.confirm(`Remove ${e.firstName}? Consider deactivating instead to keep history.`)) remove('employees', e.id); }} aria-label={`Remove ${e.firstName}`}><Trash2 className="w-4 h-4" /></Button>
                )}
              </td>
            </tr>
          ))}
        </Table>
      )}
      {tab === 'attendance' && <Attendance />}
      {tab === 'shifts' && <Shifts />}
      {tab === 'performance' && <Performance />}
      {tab === 'activity' && <Activity />}
      {tab === 'permissions' && <Permissions />}
      {editing && <EmployeeEditor employee={editing} onClose={() => setEditing(null)} />}
    </div>
  );
}

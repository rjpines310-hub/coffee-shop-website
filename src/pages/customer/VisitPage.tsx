import { Clock, Mail, MapPin, Phone } from 'lucide-react';
import { useStore } from '../../store';
import { DAY_NAMES, fmtTime, openStatus } from '../../lib/hours';

export default function VisitPage() {
  const { settings, branches } = useStore();
  const status = openStatus(settings);
  const today = new Date().getDay();

  return (
    <div className="container mx-auto px-4 py-12">
      <h1 className="font-display text-5xl font-black text-espresso mb-2">Visit us</h1>
      <p className="text-gray-600 text-lg mb-10">Drop by for a cup, or order ahead and skip the line.</p>

      <div className="grid lg:grid-cols-3 gap-6 mb-10">
        <div className="bg-white rounded-3xl shadow-sm p-6">
          <h2 className="font-bold text-xl mb-4 flex items-center gap-2"><Clock className="w-5 h-5 text-caramel" /> Opening hours</h2>
          <p className={`mb-4 font-semibold ${status.open ? 'text-green-700' : 'text-gray-500'}`}>{status.label}</p>
          <ul className="space-y-1.5">
            {settings.hours.map((h, d) => (
              <li key={d} className={`flex justify-between ${d === today ? 'font-bold text-espresso' : 'text-gray-600'}`}>
                <span>{DAY_NAMES[d]}</span>
                <span>{h.closed ? 'Closed' : `${fmtTime(h.open)} – ${fmtTime(h.close)}`}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="bg-white rounded-3xl shadow-sm p-6">
          <h2 className="font-bold text-xl mb-4">Contact</h2>
          <ul className="space-y-3 text-gray-700">
            <li className="flex gap-3"><MapPin className="w-5 h-5 text-caramel shrink-0" /> {settings.address}, {settings.city}</li>
            <li><a href={`tel:${settings.phone.replace(/\s/g, '')}`} className="flex gap-3 hover:text-caramel"><Phone className="w-5 h-5 text-caramel" /> {settings.phone}</a></li>
            <li><a href={`mailto:${settings.email}`} className="flex gap-3 hover:text-caramel"><Mail className="w-5 h-5 text-caramel" /> {settings.email}</a></li>
          </ul>
        </div>
        <div className="bg-white rounded-3xl shadow-sm p-6">
          <h2 className="font-bold text-xl mb-4">Our branches</h2>
          <ul className="space-y-4">
            {branches.filter((b) => b.active).map((b) => (
              <li key={b.id}>
                <p className="font-semibold text-espresso">{b.name}</p>
                <p className="text-sm text-gray-600">{b.address}</p>
                <p className="text-sm text-gray-500">{b.phone}</p>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="rounded-3xl overflow-hidden shadow-md bg-gray-100">
        <iframe
          title="Map to brew&bite"
          src={`https://www.google.com/maps?q=${encodeURIComponent(settings.mapQuery)}&output=embed`}
          className="w-full h-[400px] border-0"
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
        />
      </div>
    </div>
  );
}

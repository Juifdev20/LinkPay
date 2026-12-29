import { Ic } from './Ic';

/** Illustrations de l'application : écrans fictifs (données d'exemple), rendues en HTML pour rester nettes et légères. */

export function PhoneFrame({ children, className = '' }: { children: any; className?: string }) {
  return (
    <div className={`relative mx-auto w-[250px] rounded-[38px] bg-[#0a1270] p-[7px] shadow-pop ring-1 ring-white/10 ${className}`}>
      <div className="absolute left-1/2 top-[11px] z-10 h-[18px] w-[76px] -translate-x-1/2 rounded-full bg-[#0a1270]" />
      <div className="overflow-hidden rounded-[32px] bg-white text-[#0a1270]">{children}</div>
    </div>
  );
}

const rows = [
  { i: 'store', t: 'Boulangerie Kivu', a: '− 4,50 $', c: 'text-red-600' },
  { i: 'smartphone', t: 'Recharge M-Pesa', a: '+ 50,00 $', c: 'text-emerald-700' },
  { i: 'store', t: 'Marché Central', a: '− 18 500 FC', c: 'text-red-600' },
];

export function PhoneWallet({ className = '' }: { className?: string }) {
  return (
    <PhoneFrame className={className}>
      <div className="px-4 pb-4 pt-9">
        <div className="flex items-start justify-between">
          <div><div className="text-[9px] text-slate-500">Bonjour</div><div className="text-[13px] font-bold">Amina K.</div></div>
          <span className="grid h-7 w-7 place-items-center rounded-full bg-slate-100"><Ic name="bell" size={13} /></span>
        </div>
        <div className="relative mt-3 overflow-hidden rounded-2xl bg-gradient-to-br from-[#0f24c9] to-[#1230f8] p-3.5 text-white">
          <div className="absolute -right-6 -top-6 h-24 w-24 rounded-full bg-white/10" />
          <div className="flex items-center gap-1 text-[9px]"><span className="rounded-full bg-white px-2 py-[1px] font-bold text-[#1230f8]">USD</span><span className="opacity-70">CDF</span><span className="ml-1 opacity-70">Solde disponible</span></div>
          <div className="mt-2 text-[26px] font-extrabold leading-none">1 240,50 <span className="text-sm">$</span></div>
          <div className="mt-1.5 text-[8px] opacity-70">N° 9243 0012 3456</div>
        </div>
        <div className="mt-3 grid grid-cols-4 gap-1 text-center text-[8px] font-medium">
          {[['send', 'Envoyer'], ['receive', 'Recevoir'], ['scan', 'Payer'], ['out', 'Retirer']].map(([i, l]) => (
            <div key={l}><span className="mx-auto grid h-8 w-8 place-items-center rounded-xl bg-[#eef1ff] text-[#1230f8]"><Ic name={i} size={14} /></span><div className="mt-1">{l}</div></div>
          ))}
        </div>
        <div className="mt-3 text-[9px] font-bold">Récent</div>
        <div className="mt-1.5 space-y-1.5">
          {rows.map((r) => (
            <div key={r.t} className="flex items-center gap-2 text-[9px]">
              <span className="grid h-6 w-6 place-items-center rounded-lg bg-[#eef1ff] text-[#1230f8]"><Ic name={r.i} size={11} /></span>
              <span className="flex-1 font-medium">{r.t}</span><span className={`font-bold ${r.c}`}>{r.a}</span>
            </div>
          ))}
        </div>
      </div>
    </PhoneFrame>
  );
}

export function PhonePay({ className = '' }: { className?: string }) {
  return (
    <PhoneFrame className={className}>
      <div className="px-4 pb-4 pt-9 text-center">
        <div className="flex items-center justify-between text-[11px] font-bold"><span>Payer</span><Ic name="x" size={12} /></div>
        <div className="mt-1 text-[8px] text-slate-500">Scannez le QR du commerçant</div>
        <div className="relative mx-auto mt-3 grid h-[150px] w-[150px] place-items-center rounded-2xl bg-[#0a1270]">
          <span className="absolute left-2 top-2 h-5 w-5 rounded-tl-lg border-l-[3px] border-t-[3px] border-sky-400" />
          <span className="absolute right-2 top-2 h-5 w-5 rounded-tr-lg border-r-[3px] border-t-[3px] border-sky-400" />
          <span className="absolute bottom-2 left-2 h-5 w-5 rounded-bl-lg border-b-[3px] border-l-[3px] border-sky-400" />
          <span className="absolute bottom-2 right-2 h-5 w-5 rounded-br-lg border-b-[3px] border-r-[3px] border-sky-400" />
          <Ic name="qr" size={64} className="text-white" stroke={1.4} />
        </div>
        <div className="mt-3 text-[8px] text-slate-500">Boutique Mwangaza</div>
        <div className="text-[20px] font-extrabold">12,00 $</div>
        <div className="mt-1 flex justify-center gap-1"><i className="h-1 w-1 rounded-full bg-[#0a1270]" /><i className="h-1 w-1 rounded-full bg-[#0a1270]" /><i className="h-1 w-1 rounded-full bg-[#0a1270]" /><i className="h-1 w-1 rounded-full bg-slate-300" /></div>
        <div className="mt-3 rounded-xl bg-[#1230f8] py-2 text-[10px] font-bold text-white">Confirmer avec le PIN</div>
      </div>
    </PhoneFrame>
  );
}

const items = [['Eau 1,5 L', '1,50 $'], ['Pain', '0,60 $'], ['Riz 5 kg', '7,50 $'], ['Huile 1 L', '3,20 $'], ['Savon', '0,60 $'], ['Sucre', '1,90 $'], ['Lait', '4,40 $'], ['Café', '3,10 $']];

export function DeskPos({ className = '', compact = false }: { className?: string; compact?: boolean }) {
  return (
    <div className={`overflow-hidden rounded-xl bg-white text-[#0a1270] shadow-pop ring-1 ring-black/5 ${className}`}>
      <div className="flex items-center gap-1.5 border-b border-slate-100 bg-slate-50 px-3 py-1.5">
        <i className="h-2 w-2 rounded-full bg-red-400" /><i className="h-2 w-2 rounded-full bg-amber-400" /><i className="h-2 w-2 rounded-full bg-emerald-400" />
        <span className="ml-2 text-[8px] text-slate-500">ScanLinkPay — Caisse</span>
        <span className="ml-auto flex items-center gap-1 rounded-full bg-amber-100 px-2 py-[2px] text-[7px] font-bold text-amber-700"><Ic name="wifioff" size={8} />Hors ligne · 3 ventes à synchroniser</span>
      </div>
      <div className="flex">
        <div className="w-[70px] shrink-0 bg-[#0a1270] p-2 text-[8px] text-white/70">
          <div className="rounded-md bg-white/15 px-2 py-1 font-bold text-white">Caisse</div>
          {['Stock', 'Rapports', 'Équipe'].map((l) => <div key={l} className="px-2 py-1.5">{l}</div>)}
        </div>
        <div className="min-w-0 flex-1 p-2.5">
          <div className="rounded-md border border-slate-200 px-2 py-1.5 text-[8px] text-slate-500">▥ Scanner un code-barres…</div>
          <div className="mt-2 grid grid-cols-4 gap-1.5">
            {(compact ? items.slice(0, 8) : items).map(([n, p]) => (
              <div key={n} className="rounded-md border border-slate-100 p-1.5 text-[7px]">
                <div className="h-5 rounded bg-gradient-to-br from-[#dfe5ff] to-[#c7d2ff]" />
                <div className="mt-1 font-semibold leading-tight">{n}</div><div className="font-bold text-[#1230f8]">{p}</div>
              </div>
            ))}
          </div>
        </div>
        <div className="hidden w-[118px] shrink-0 border-l border-slate-100 p-2.5 text-[8px] sm:block">
          <div className="font-bold">Ticket n° 0148</div>
          <div className="mt-1.5 space-y-1">
            {[['3 × Eau 1,5 L', '4,50 $'], ['1 × Riz 5 kg', '7,50 $'], ['2 × Pain', '1,60 $']].map(([a, b]) => <div key={a} className="flex justify-between"><span>{a}</span><b>{b}</b></div>)}
          </div>
          <div className="mt-2 flex justify-between border-t border-slate-100 pt-1.5 text-[9px] font-extrabold"><span>Total</span><span>13,60 $</span></div>
          <div className="mt-2 grid grid-cols-2 gap-1"><span className="rounded border border-slate-200 px-1 py-1 text-center">Espèces</span><span className="rounded border border-[#1230f8] bg-[#eef1ff] px-1 py-1 text-center font-bold text-[#1230f8]">QR ScanLinkPay</span></div>
          <div className="mt-2 flex items-center justify-center gap-1 rounded-lg bg-[#1230f8] py-1.5 font-bold text-white"><Ic name="printer" size={9} />Encaisser et imprimer</div>
        </div>
      </div>
    </div>
  );
}

export function CardMock({ className = '' }: { className?: string }) {
  return (
    <div className={`relative aspect-[1.586] w-full max-w-[420px] overflow-hidden rounded-[22px] bg-gradient-to-br from-[#0a1270] via-[#0f24c9] to-[#1230f8] p-5 text-white shadow-pop ${className}`}>
      <div className="absolute -right-10 -top-10 h-44 w-44 rounded-full bg-white/10" />
      <div className="absolute -bottom-16 left-10 h-40 w-40 rounded-full bg-sky-400/20" />
      <div className="relative flex items-start justify-between">
        <div><div className="text-xl font-extrabold">ScanLink<span className="text-sky-400">Pay</span></div><div className="text-[7px] tracking-[.2em] text-white/60">PAYEZ. RECEVEZ. SIMPLEMENT.</div></div>
        <span className="rounded bg-white/15 px-2 py-0.5 text-[8px] font-bold">CDF · USD</span>
      </div>
      <div className="relative mt-3 flex items-end justify-between">
        <div className="max-w-[48%]"><div className="text-[10px] font-bold">Scannez pour payer</div><div className="mt-1 text-[7px] leading-snug text-white/70">Présentez cette carte, scannez le code et confirmez avec votre PIN.</div></div>
        <div className="grid h-[84px] w-[84px] place-items-center rounded-lg bg-white p-1.5 text-[#0a1270]"><Ic name="qr" size={70} stroke={1.4} /></div>
      </div>
      <div className="absolute bottom-4 left-5 right-5">
        <div className="text-[17px] font-bold tracking-[.14em]">9243 0012 3456 7895</div>
        <div className="mt-1 flex justify-between text-[8px] text-white/70"><span>TITULAIRE<br /><b className="text-[10px] text-white">AMINA KABONGO</b></span><span className="text-right">VALABLE JUSQU'À<br /><b className="text-[10px] text-white">12/29</b></span></div>
      </div>
    </div>
  );
}

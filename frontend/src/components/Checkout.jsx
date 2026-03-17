import React, { useState } from 'react';
import { CreditCard, CheckCircle, AlertCircle, ShieldCheck, ChevronLeft } from 'lucide-react';

export default function Checkout({ cartItems, onCheckoutComplete, onBack }) {
  const [loading, setLoading] = useState(false);
  const [successStatus, setSuccessStatus] = useState(null);
  const [errorStatus, setErrorStatus] = useState(null);
  const [focusedField, setFocusedField] = useState(null);

  const [formData, setFormData] = useState({
    card_number: '',
    expiry: '',
    cvv: '',
    name: ''
  });

  const total = cartItems.reduce((sum, item) => sum + item.price, 0);

  // Total is inclusive of 18% GST (Total = Base * 1.18 -> Total/1.18 = Base)
  const taxable_amount = total / 1.18;
  const tax_amount = total - taxable_amount;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setErrorStatus(null);
    setSuccessStatus(null);

    try {
      const response = await fetch('http://localhost:8000/api/payment/visa', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          // Simulate the frontend tokenizing the card before hitting the merchant backend
          network_token: 'tok_mock_' + formData.card_number.replace(/\s+/g, '').slice(-4),
          cryptogram: 'c_tavv_ui_mock',
          amount: total
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Payment failed");
      }

      setSuccessStatus(data);
      setTimeout(() => {
        onCheckoutComplete();
      }, 3000);

    } catch (err) {
      setErrorStatus(err.message);
    } finally {
      setLoading(false);
    }
  };

  const formatCardNumber = (value) => {
    const v = value.replace(/\s+/g, '').replace(/[^0-9]/gi, '');
    const matches = v.match(/\d{4,16}/g);
    const match = matches && matches[0] || '';
    const parts = [];

    for (let i = 0, len = match.length; i < len; i += 4) {
      parts.push(match.substring(i, i + 4));
    }

    if (parts.length) {
      return parts.join(' ');
    } else {
      return value;
    }
  };

  if (cartItems.length === 0 && !successStatus) {
    return <div className="text-center py-12 text-gray-500">Your cart is empty.</div>;
  }

  if (successStatus) {
    return (
      <div className="max-w-md mx-auto mt-12 p-8 bg-white rounded-xl shadow-lg text-center animate-in fade-in zoom-in duration-500">
        <CheckCircle className="w-16 h-16 text-emerald-500 mx-auto mb-4" />
        <h2 className="text-2xl font-bold text-gray-900 mb-2">Payment Successful!</h2>
        <p className="text-gray-600 mb-4">{successStatus.message}</p>
        <p className="text-sm font-mono text-gray-500 bg-gray-50 p-2 rounded">
          TXN ID: {successStatus.transaction_id}
        </p>
        <p className="text-sm text-gray-500 mt-4 animate-pulse">Redirecting...</p>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto h-full flex flex-col animate-in fade-in slide-in-from-bottom-5 duration-500">

      <div className="w-full flex justify-start mb-6">
        <button
          onClick={onBack}
          className="p-2 hover:bg-white/50 backdrop-blur-sm rounded-xl text-slate-600 hover:text-slate-900 transition flex items-center gap-2 font-medium border border-transparent hover:border-slate-200"
        >
          <ChevronLeft className="w-5 h-5" /> Back to Cart
        </button>
      </div>

      {/* Interactive Visa Card & Form Column */}
      <div className="flex-1 w-full mx-auto flex flex-col gap-8">

        {/* The Interactive CSS Visa Card */}
        <div className="relative w-full max-w-sm mx-auto" style={{ perspective: '1000px' }}>
          <div
            className={`w-full h-56 rounded-2xl p-6 text-white shadow-2xl transition-all duration-700 relative`}
            style={{
              transformStyle: 'preserve-3d',
              transform: focusedField === 'cvv' ? 'rotateY(180deg)' : 'rotateY(0deg)'
            }}
          >
            {/* Front of Card */}
            <div
              className={`absolute inset-0 w-full h-full rounded-2xl bg-gradient-to-tr from-slate-900 via-indigo-900 to-slate-900 p-6 flex flex-col justify-between overflow-hidden shadow-[0_20px_50px_-15px_rgba(55,48,163,0.5)] border border-white/10`}
              style={{ backfaceVisibility: 'hidden' }}
            >
              {/* Card Background Pattern */}
              <div className="absolute inset-0 opacity-20 bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-indigo-300 via-transparent to-transparent pointer-events-none"></div>

              {/* Top Row: Chip & Logo */}
              <div className="flex justify-between items-start relative z-10">
                <div className="w-12 h-9 bg-gradient-to-br from-yellow-200 to-yellow-500 rounded-md overflow-hidden flex flex-wrap gap-0.5 p-0.5 opacity-90 shadow-sm">
                  {/* Fake chip lines */}
                  <div className="w-full h-[3px] bg-yellow-600/30 rounded-full" style={{ width: '16px' }}></div>
                  <div className="w-full h-[3px] bg-yellow-600/30 rounded-full" style={{ width: '24px' }}></div>
                  <div className="w-full h-[3px] bg-yellow-600/30 rounded-full" style={{ width: '20px' }}></div>
                  <div className="w-full h-[3px] bg-yellow-600/30 rounded-full" style={{ width: '12px' }}></div>
                </div>
                {/* Visa Logo Text CSS representation */}
                <div className="italic font-bold text-2xl tracking-tighter text-white drop-shadow-md pr-1">
                  VISA
                </div>
              </div>

              {/* Middle Row: Card Number */}
              <div className={`mt-6 mb-2 tracking-[0.2em] font-mono text-xl md:text-2xl transition-all duration-300 ${focusedField === 'card_number' ? 'text-white scale-105 origin-left drop-shadow-[0_0_8px_rgba(255,255,255,0.5)]' : 'text-slate-200'}`}>
                {formData.card_number || '•••• •••• •••• ••••'}
              </div>

              {/* Bottom Row: Name & Expiry */}
              <div className="flex justify-between items-end relative z-10">
                <div className="flex flex-col">
                  <span className="text-[10px] uppercase tracking-widest text-indigo-300 mb-1 opacity-80">CardHolder Name</span>
                  <span className={`font-medium tracking-wider uppercase transition-colors truncate max-w-[150px] ${focusedField === 'name' ? 'text-white' : 'text-slate-300'}`}>
                    {formData.name || 'YOUR NAME'}
                  </span>
                </div>
                <div className="flex flex-col items-end">
                  <span className="text-[10px] uppercase tracking-widest text-indigo-300 mb-1 opacity-80">Valid Thru</span>
                  <span className={`font-mono tracking-widest transition-colors ${focusedField === 'expiry' ? 'text-white' : 'text-slate-300'}`}>
                    {formData.expiry || 'MM/YY'}
                  </span>
                </div>
              </div>
            </div>

            {/* Back of Card (Shown when CVV is focused) */}
            <div
              className={`absolute inset-0 w-full h-full rounded-2xl bg-gradient-to-tr from-slate-900 to-indigo-950 flex flex-col justify-start shadow-[0_20px_50px_-15px_rgba(55,48,163,0.5)] border border-white/10`}
              style={{ backfaceVisibility: 'hidden', transform: 'rotateY(180deg)' }}
            >
              <div className="w-full h-12 bg-black mt-6 opacity-80"></div>
              <div className="px-6 mt-4">
                <div className="w-full h-10 bg-white rounded flex items-center justify-end px-3">
                  <span className="font-mono text-slate-800 text-lg tracking-widest">{formData.cvv || '•••'}</span>
                </div>
                <p className="text-[10px] text-slate-400 mt-3 pr-2 text-right">This card is property of Universal Commerce Protocol.</p>
              </div>
            </div>

          </div>
        </div>

        {/* Payment Form Container */}
        <div className="bg-white rounded-3xl shadow-[0_10px_40px_-15px_rgba(0,0,0,0.1)] border border-slate-100 overflow-hidden">
          <div className="px-6 py-8 sm:p-10">
            <div className="flex items-center gap-3 mb-8">
              <div className="bg-indigo-50 p-3 rounded-2xl text-indigo-600">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <div>
                <h2 className="text-xl font-extrabold text-slate-900 tracking-tight">Secure Payment</h2>
                <p className="text-sm text-slate-500 mt-1">Encrypted processing simulated via API</p>
              </div>
            </div>

            {errorStatus && (
              <div className="mb-6 p-4 bg-rose-50 border border-rose-100 text-rose-700 rounded-2xl flex items-center gap-3 text-sm font-medium shadow-sm animate-pulse">
                <AlertCircle className="w-5 h-5 flex-shrink-0" />
                {errorStatus}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-5">

              <div className="space-y-1.5">
                <label className="text-sm font-semibold text-slate-700 ml-1">Cardholder Name</label>
                <input
                  type="text"
                  required
                  placeholder="John Doe"
                  className="w-full px-5 py-3.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500 hover:border-indigo-300 transition-all font-medium text-slate-800 tracking-wide outline-none placeholder:text-slate-400"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value.toUpperCase() })}
                  onFocus={() => setFocusedField('name')}
                  onBlur={() => setFocusedField(null)}
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-sm font-semibold text-slate-700 ml-1">Card Number</label>
                <div className="relative">
                  <input
                    type="text"
                    required
                    maxLength="19"
                    placeholder="4000 1234 5678 9010"
                    className="w-full px-5 py-3.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500 hover:border-indigo-300 transition-all font-mono font-medium text-indigo-900 tracking-wider outline-none placeholder:text-slate-400 placeholder:font-sans"
                    value={formData.card_number}
                    onChange={(e) => {
                      const formatted = formatCardNumber(e.target.value);
                      setFormData({ ...formData, card_number: formatted })
                    }}
                    onFocus={() => setFocusedField('card_number')}
                    onBlur={() => setFocusedField(null)}
                  />
                  <CreditCard className="absolute right-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-5">
                <div className="space-y-1.5">
                  <label className="text-sm font-semibold text-slate-700 ml-1">Expiry Date</label>
                  <input
                    type="text"
                    required
                    maxLength="5"
                    placeholder="MM/YY"
                    className="w-full px-5 py-3.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500 hover:border-indigo-300 transition-all font-mono font-medium text-indigo-900 tracking-wider outline-none placeholder:text-slate-400 placeholder:font-sans text-center"
                    value={formData.expiry}
                    onChange={(e) => {
                      let val = e.target.value.replace(/\D/g, '');
                      if (val.length >= 2) {
                        val = val.substring(0, 2) + '/' + val.substring(2, 4);
                      }
                      setFormData({ ...formData, expiry: val })
                    }}
                    onFocus={() => setFocusedField('expiry')}
                    onBlur={() => setFocusedField(null)}
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-sm font-semibold text-slate-700 ml-1">CVV</label>
                  <input
                    type="text"
                    required
                    maxLength="3"
                    placeholder="123"
                    className="w-full px-5 py-3.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500 hover:border-indigo-300 transition-all font-mono font-medium text-indigo-900 tracking-wider outline-none placeholder:text-slate-400 placeholder:font-sans text-center"
                    value={formData.cvv}
                    onChange={(e) => setFormData({ ...formData, cvv: e.target.value.replace(/\D/g, '').substring(0, 3) })}
                    onFocus={() => setFocusedField('cvv')}
                    onBlur={() => setFocusedField(null)}
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full mt-6 relative group overflow-hidden bg-slate-900 text-white font-bold py-4 px-6 rounded-xl hover:bg-slate-800 transition-colors disabled:opacity-70 disabled:cursor-not-allowed flex items-center justify-center shadow-lg hover:shadow-xl hover:-translate-y-0.5"
              >
                <div className="absolute inset-0 w-full h-full bg-gradient-to-r from-indigo-500 via-purple-500 to-indigo-500 opacity-0 group-hover:opacity-100 transition-opacity duration-500 bg-[length:200%_auto] animate-gradient"></div>
                <span className="relative z-10 flex items-center gap-2 text-base">
                  {loading ? (
                    <>Processing Securely...</>
                  ) : (
                    <>Confirm Payment · ₹{total.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</>
                  )}
                </span>
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}

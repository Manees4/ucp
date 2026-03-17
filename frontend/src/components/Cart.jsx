import React from 'react';
import { ShoppingBag, ChevronLeft, ArrowRight, ShieldCheck, Plus, Minus, Trash2 } from 'lucide-react';

export default function Cart({ cartItems, onProceedToPayment, onBack, onAddOne, onRemoveOne, onDelete }) {
  const total = cartItems.reduce((sum, item) => sum + item.price, 0);
  const taxable_amount = total / 1.18;
  const tax_amount = total - taxable_amount;

  if (cartItems.length === 0) {
    return (
      <div className="text-center py-20 text-gray-500 flex flex-col items-center animate-in fade-in duration-500">
         <ShoppingBag className="w-16 h-16 text-slate-300 mb-4" />
         <h2 className="text-2xl font-bold text-slate-700 mb-6">Your cart is empty.</h2>
         <button 
           onClick={onBack}
           className="px-6 py-3 bg-indigo-600 text-white font-bold rounded-xl shadow-md hover:bg-indigo-700 transition"
         >
           Browse Products
         </button>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto h-full flex flex-col gap-8 animate-in fade-in slide-in-from-bottom-5 duration-500">
      <div className="flex items-center gap-4 mb-2">
         <button 
            onClick={onBack}
            className="p-2 hover:bg-slate-100 rounded-lg text-slate-500 hover:text-slate-800 transition"
         >
            <ChevronLeft className="w-6 h-6" />
         </button>
         <h2 className="text-3xl font-extrabold tracking-tight text-slate-900 bg-clip-text text-transparent bg-gradient-to-r from-slate-900 to-indigo-900">
            Your Cart
         </h2>
      </div>

      <div className="bg-white/80 backdrop-blur-md rounded-3xl p-6 md:p-8 border border-slate-200 shadow-sm flex flex-col gap-6">
         <div className="space-y-4 max-h-[50vh] overflow-y-auto pr-2 custom-scrollbar">
            {Object.values(cartItems.reduce((acc, item) => {
               if (!acc[item.id]) {
                  acc[item.id] = { ...item, quantity: 0 };
               }
               acc[item.id].quantity += 1;
               return acc;
            }, {})).map((item, idx) => (
               <div key={idx} className="flex gap-4 items-center bg-white p-4 rounded-2xl shadow-sm border border-slate-50 hover:border-indigo-100 transition">
                  <div className="w-20 h-20 bg-slate-50 rounded-xl p-1 border border-slate-100 flex-shrink-0 relative">
                    <img src={item.image} alt={item.name} className="w-full h-full object-cover rounded-lg mix-blend-multiply" />
                    {item.quantity > 1 && (
                      <span className="absolute -top-2 -right-2 bg-slate-900 text-white text-[11px] font-bold px-2 py-0.5 rounded-md shadow-sm">
                        x{item.quantity}
                      </span>
                    )}
                  </div>
                  <div className="flex-1 min-w-0 flex flex-col justify-center">
                    <p className="text-lg font-bold text-slate-800 truncate">{item.name}</p>
                    <p className="text-sm text-slate-500 line-clamp-1">{item.description}</p>
                  </div>
                  
                  <div className="flex flex-col items-end gap-2 shrink-0">
                    <p className="text-xl text-indigo-600 font-extrabold">₹{(item.price * item.quantity).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
                    
                    <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-lg p-1 shadow-sm">
                      <button 
                        onClick={() => onRemoveOne(item)}
                        className="p-1.5 bg-white hover:bg-slate-200 rounded-md text-slate-500 hover:text-slate-800 transition shadow-sm border border-slate-100"
                        title="Decrease quantity"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="text-sm font-bold text-slate-700 min-w-[1.5rem] text-center">{item.quantity}</span>
                      <button 
                        onClick={() => onAddOne(item)}
                        className="p-1.5 bg-white hover:bg-slate-200 rounded-md text-slate-500 hover:text-slate-800 transition shadow-sm border border-slate-100"
                        title="Increase quantity"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                      <div className="w-px h-5 bg-slate-300 mx-1"></div>
                      <button 
                        onClick={() => onDelete(item)}
                        className="p-1.5 bg-red-50 hover:bg-red-100 rounded-md text-red-500 hover:text-red-600 transition shadow-sm border border-red-100"
                        title="Remove all"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
               </div>
            ))}
         </div>

         <div className="pt-6 border-t border-slate-200">
            <div className="flex justify-between items-center mb-3">
              <span className="text-base font-medium text-slate-500">Subtotal (excl. Tax)</span>
              <span className="text-base font-bold text-slate-700">₹{taxable_amount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
            </div>
            <div className="flex justify-between items-center mb-5">
              <span className="text-base font-medium text-slate-500">GST (18%)</span>
              <span className="text-base font-bold text-slate-700">₹{tax_amount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
            </div>
            <div className="flex justify-between items-center pt-5 border-t border-slate-200">
              <span className="text-xl font-bold text-slate-900">Total</span>
              <span className="text-4xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-indigo-600 to-purple-600 tracking-tight">₹{total.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
            </div>
         </div>
         
         <div className="mt-6 flex flex-col sm:flex-row gap-4 justify-between items-center border-t border-slate-100 pt-6">
             <div className="flex items-center gap-2 text-xs font-medium text-slate-400">
                 <ShieldCheck className="w-5 h-5 text-indigo-400" />
                 <span>Secured by Universal Commerce Protocol</span>
             </div>
             
             <button 
                 onClick={onProceedToPayment}
                 className="w-full sm:w-auto relative group overflow-hidden bg-slate-900 text-white font-bold py-4 px-8 rounded-xl hover:bg-slate-800 transition-colors flex items-center justify-center gap-2 shadow-lg hover:shadow-xl hover:-translate-y-0.5"
             >
                 <div className="absolute inset-0 w-full h-full bg-gradient-to-r from-indigo-500 via-purple-500 to-indigo-500 opacity-0 group-hover:opacity-100 transition-opacity duration-500 bg-[length:200%_auto] animate-gradient"></div>
                 <span className="relative z-10 flex items-center gap-2 text-base">
                    Proceed to Payment <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
                 </span>
             </button>
         </div>
      </div>
    </div>
  );
}

import React, { useState, useEffect, useRef } from 'react';
import { MessageCircle, X, Send, Bot, ShoppingCart, CreditCard, Trash2 } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

export default function ChatWidget({ inline = false, onCheckoutUpdate }) {
  const [isOpen, setIsOpen] = useState(inline ? true : false);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const ws = useRef(null);
  const messagesEndRef = useRef(null);

  useEffect(() => {
    if (inline) setIsOpen(true);
  }, [inline]);

  useEffect(() => {
    if (isOpen && !ws.current) {
      ws.current = new WebSocket("ws://localhost:8000/ws/chat");
      ws.current.onmessage = (event) => {
        try {
          const message = JSON.parse(event.data);
          setIsLoading(false);
          if (message.type === 'error') {
            setMessages(prev => [...prev, { type: "agent", text: `**Error:** ${message.text}` }]);
          } else {
            setMessages(prev => [...prev, message]);
            if (message.ui_type === 'checkout' && message.checkout?.items && onCheckoutUpdate) {
              onCheckoutUpdate(message.checkout.items);
            }
          }
        } catch (e) {
          console.error("Failed to parse websocket message", e);
        }
      };

      ws.current.onclose = () => {
        console.log("WebSocket Disconnected");
      };
    }

    // Auto-scroll just the chat container (prevent whole page jumping)
    setTimeout(() => {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }, 50);

  }, [isOpen, messages]);

  const sendMessage = (e) => {
    e?.preventDefault();
    if (!input.trim() || !ws.current) return;

    // Add user message locally
    setMessages(prev => [...prev, { type: "user", text: input }]);
    setIsLoading(true);

    // Send to server
    ws.current.send(input);
    setInput("");
  };

  const sendAction = (actionText) => {
    if (!ws.current) return;
    setMessages(prev => [...prev, { type: "user", text: actionText }]);
    setIsLoading(true);
    ws.current.send(actionText);
  };

  const renderProductList = (products) => {
    if (!products || products.length === 0) return null;
    return (
      <div className="flex flex-col gap-3 mt-3">
        {products.map(p => (
          <div key={p.id} className="bg-white border border-gray-100 rounded-xl p-3 shadow-sm flex flex-col sm:flex-row gap-3 justify-between sm:items-center group hover:border-indigo-200 hover:shadow-md transition-all">
            <div className="flex flex-row gap-3 items-center">
              {p.image && <img src={p.image} alt={p.name} className="w-16 h-16 object-cover rounded-lg border border-gray-100 shrink-0" />}
              <div className="flex flex-col">
                <p className="font-semibold text-gray-800 text-sm leading-tight">{p.name}</p>
                {p.description && <p className="text-gray-500 text-xs mt-1 line-clamp-2 leading-relaxed">{p.description}</p>}
                <p className="text-indigo-600 font-bold text-sm mt-1">${p.price?.toFixed(2)}</p>
              </div>
            </div>
            <button
              onClick={() => sendAction(`I want to buy the ${p.name}`)}
              className="w-full sm:w-auto mt-2 sm:mt-0 bg-indigo-50 text-indigo-600 p-2 px-3 rounded-lg hover:bg-indigo-600 hover:text-white transition flex items-center justify-center gap-1 text-xs font-semibold shrink-0"
            >
              <ShoppingCart className="w-4 h-4" />
              Add
            </button>
          </div>
        ))}
      </div>
    );
  };

  const renderCheckout = (checkout) => {
    if (!checkout) return null;
    return (
      <div className="bg-gradient-to-br from-indigo-50 to-purple-50 border border-indigo-100 rounded-xl p-4 mt-3 shadow-sm">
        <div className="flex justify-between items-center mb-2">
          <h4 className="font-bold text-gray-800 text-sm flex items-center gap-2">
            <ShoppingCart className="w-4 h-4 text-indigo-600" />
            Checkout Summary
          </h4>
          <span className="bg-indigo-600 text-white text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-full font-bold">
            {checkout.status}
          </span>
        </div>
        <div className="space-y-1 my-3">
          <div className="flex justify-between text-sm">
            <span className="text-gray-600">Items:</span>
            <span className="font-medium">{checkout.items_count}</span>
          </div>
          <div className="flex justify-between text-sm mt-2">
            <span className="text-gray-600 font-semibold">Total (incl. 18% GST):</span>
            <span className="font-bold text-lg text-indigo-700">₹{checkout.total_amount?.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
          </div>
          {checkout.tax_amount && (
            <div className="flex justify-between text-xs mt-1 text-gray-500">
              <span>Includes GST (18%)</span>
              <span>₹{checkout.tax_amount?.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
            </div>
          )}
        </div>

        {checkout.items && checkout.items.length > 0 && (() => {
          const groupedItems = Object.values(checkout.items.reduce((acc, item) => {
            if (!acc[item.id]) {
              acc[item.id] = { ...item, quantity: 0 };
            }
            acc[item.id].quantity += 1;
            return acc;
          }, {}));

          return (
            <div className="flex flex-col gap-2 mt-4 bg-white/50 p-2 rounded-xl">
              <h5 className="text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">Cart Items</h5>
              {groupedItems.map((item, idx) => (
                <div key={idx} className="flex justify-between items-center bg-white p-2 border border-gray-100 rounded-lg shadow-sm">
                  <div className="flex items-center gap-2 overflow-hidden flex-1">
                    {item.image && <img src={item.image} alt={item.name} className="w-8 h-8 rounded object-cover" />}
                    <span className="text-xs font-medium text-gray-800 truncate">
                      {item.name}
                      {item.quantity > 1 && <span className="ml-1.5 bg-indigo-100 text-indigo-700 px-1.5 py-0.5 rounded-md text-[10px] font-bold">x{item.quantity}</span>}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="text-xs font-bold text-indigo-600">₹{(item.price * item.quantity)?.toLocaleString('en-IN')}</span>
                    <button
                      onClick={() => sendAction(item.quantity > 1 ? `Remove one ${item.name} from my checkout` : `Remove ${item.name} from my checkout`)}
                      className="text-gray-400 hover:text-red-500 transition-colors p-1 bg-gray-50 hover:bg-red-50 rounded"
                      title={item.quantity > 1 ? "Remove 1 from checkout" : "Remove from checkout"}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          );
        })()}

        <div className="flex flex-col gap-2 mt-4">
          <button
            onClick={() => sendAction(`Pay ₹${checkout.total_amount} with Visa`)}
            className="w-full bg-blue-600 text-white p-2.5 rounded-xl hover:bg-blue-700 transition flex items-center justify-center gap-2 font-semibold text-sm shadow-md"
          >
            <CreditCard className="w-4 h-4" />
            Pay with Visa
          </button>
          <button
            onClick={() => sendAction(`Cancel checkout`)}
            className="w-full bg-white text-red-600 border border-red-100 p-2 rounded-xl hover:bg-red-50 transition flex items-center justify-center gap-2 font-medium text-sm"
          >
            <Trash2 className="w-4 h-4" />
            Cancel
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className={`${inline ? "w-full flex flex-col" : "fixed bottom-6 right-6 z-50"} font-sans`}>
      {/* Premium Chat Button (Only shows if floating) */}
      {!inline && !isOpen && (
        <button
          onClick={() => setIsOpen(true)}
          className="relative group bg-gradient-to-r from-indigo-600 to-purple-600 p-0.5 rounded-full shadow-lg hover:shadow-2xl hover:shadow-indigo-500/30 transition-all transform hover:-translate-y-1 duration-300"
        >
          <div className="bg-gradient-to-r from-indigo-600 to-purple-600 text-white rounded-full p-4 flex items-center gap-2 relative z-10 overflow-hidden">
            <div className="absolute inset-0 w-full h-full bg-white opacity-0 group-hover:opacity-20 transition-opacity duration-300"></div>
            <Bot className="w-6 h-6 animate-pulse" />
            <span className="font-bold hidden sm:inline pr-2 tracking-wide text-sm">UCP Agent</span>
          </div>
          {/* Notification dot */}
          <span className="absolute top-0 right-0 w-3.5 h-3.5 bg-rose-500 border-2 border-white rounded-full animate-bounce z-20"></span>
        </button>
      )}

      {/* Premium Chat Window */}
      {isOpen && (
        <div className={`bg-white/95 backdrop-blur-xl ${inline ? "w-full min-h-[300px] max-h-[800px]" : "w-[400px] sm:w-[500px] md:w-[600px] h-[750px] max-h-[85vh]"} rounded-3xl shadow-[0_20px_60px_-15px_rgba(0,0,0,0.15)] flex flex-col overflow-hidden border border-white transform transition-all data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[side=bottom]:slide-in-from-top-2`}>
          {/* Header */}
          <div className="bg-gradient-to-r from-indigo-900 via-indigo-800 to-purple-900 p-5 flex justify-between items-center text-white shadow-md z-20 relative overflow-hidden">
            <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/cubes.png')] opacity-10"></div>
            <div className="absolute -right-10 -top-10 w-32 h-32 bg-purple-500 rounded-full blur-3xl opacity-30"></div>

            <div className="flex items-center gap-3 relative z-10 text-white">
              <div className="bg-white/20 p-2 rounded-xl backdrop-blur-sm border border-white/10 shadow-inner">
                <Bot className="w-6 h-6" />
              </div>
              <div>
                <h3 className="font-extrabold text-lg tracking-tight">AI Commerce Agent</h3>
                <p className="text-indigo-200 text-xs font-medium flex items-center gap-1.5 mt-0.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]"></span>
                  Online
                </p>
              </div>
            </div>

            <button onClick={() => setIsOpen(false)} className="hover:bg-white/20 p-2 rounded-full transition-colors relative z-10 text-indigo-100 hover:text-white">
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Messages Area */}
          <div className="flex-1 p-5 overflow-y-auto bg-slate-50/50 flex flex-col gap-5 relative">
            <div className="absolute top-0 left-0 w-full h-10 bg-gradient-to-b from-white/80 to-transparent pointer-events-none z-10"></div>

            {messages.map((msg, i) => (
              <div key={i} className={`flex ${msg.type === 'user' ? 'justify-end' : 'justify-start'}`}>
                {msg.type !== 'user' && (
                  <div className="w-9 h-9 mt-1 rounded-xl bg-gradient-to-br from-indigo-100 to-purple-100 border border-indigo-50 flex items-center justify-center mr-3 flex-shrink-0 shadow-sm">
                    <Bot className="w-5 h-5 text-indigo-600" />
                  </div>
                )}
                <div className={`max-w-[85%] p-4 shadow-sm text-[15px] leading-relaxed relative overflow-hidden break-words ${msg.type === 'user'
                    ? 'bg-slate-900 text-white rounded-2xl rounded-tr-sm font-medium tracking-wide shadow-md shadow-slate-200 whitespace-pre-wrap'
                    : 'bg-white text-slate-700 rounded-2xl rounded-tl-sm border border-slate-100'
                  }`}>
                  {msg.type === 'user' ? (
                    msg.text
                  ) : (
                    <div className="flex flex-col w-full overflow-hidden">
                      <div className="prose prose-sm prose-indigo max-w-none prose-p:my-1 prose-a:text-indigo-600 prose-strong:text-slate-900 break-words w-full">
                        <ReactMarkdown remarkPlugins={[remarkGfm]}>{msg.text}</ReactMarkdown>
                      </div>
                      {msg.ui_type === 'product_list' && renderProductList(msg.products)}
                      {msg.ui_type === 'checkout' && renderCheckout(msg.checkout)}
                    </div>
                  )}
                </div>
              </div>
            ))}

            {/* Loading Indicator */}
            {isLoading && (
              <div className="flex justify-start items-center gap-3 text-gray-400 mt-2">
                <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-50 to-purple-50 border border-indigo-50 flex items-center justify-center flex-shrink-0">
                  <Bot className="w-5 h-5 text-indigo-300" />
                </div>
                <div className="bg-white border border-slate-100 p-4 rounded-2xl rounded-tl-sm shadow-sm flex items-center gap-1.5">
                  <span className="w-2 h-2 bg-indigo-400 rounded-full animate-bounce [animation-delay:-0.3s]"></span>
                  <span className="w-2 h-2 bg-indigo-400 rounded-full animate-bounce [animation-delay:-0.15s]"></span>
                  <span className="w-2 h-2 bg-indigo-400 rounded-full animate-bounce"></span>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} className="h-4" />
          </div>

          {/* Input Area */}
          <form onSubmit={sendMessage} className="p-4 bg-white/80 backdrop-blur-md border-t border-slate-100 flex gap-3 z-20 shadow-[0_-10px_40px_-15px_rgba(0,0,0,0.05)] relative">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask anything or request checkout..."
              disabled={isLoading}
              className="flex-1 px-5 py-3.5 bg-slate-50 border border-slate-200 rounded-full focus:outline-none focus:ring-4 focus:ring-indigo-500/20 focus:border-indigo-400 transition-all text-[15px] font-medium text-slate-800 disabled:opacity-50 placeholder:text-slate-400"
            />
            <button
              type="submit"
              disabled={isLoading || !input.trim()}
              className="group bg-slate-900 text-white p-3.5 rounded-full hover:bg-indigo-600 transition-colors duration-300 disabled:opacity-50 disabled:bg-slate-200 disabled:text-slate-400 flex items-center justify-center shadow-md hover:shadow-lg focus:outline-none flex-shrink-0"
            >
              <Send className="w-5 h-5 transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

import React, { useState } from 'react';
import ProductList from './components/ProductList';
import Checkout from './components/Checkout';
import Cart from './components/Cart';
import ChatWidget from './components/ChatWidget';
import { ShoppingBag } from 'lucide-react';

function App() {
  const [cart, setCart] = useState([]);
  const [view, setView] = useState('products'); // 'products', 'cart', or 'checkout'

  const handleAddToCart = (product) => {
    setCart([...cart, product]);
  };

  const handleRemoveOneFromCart = (product) => {
    const index = cart.findIndex(item => item.id === product.id);
    if (index !== -1) {
      const newCart = [...cart];
      newCart.splice(index, 1);
      setCart(newCart);
    }
  };

  const handleDeleteFromCart = (product) => {
    setCart(cart.filter(item => item.id !== product.id));
  };

  const handleCheckoutComplete = () => {
    setCart([]);
    setView('products');
  };

  const handleAgentCheckoutUpdate = (agentItems) => {
    setCart(agentItems);
  };

  return (
    <div className="min-h-screen bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-indigo-50 via-white to-purple-50 flex flex-col font-sans selection:bg-indigo-300 relative overflow-hidden">
      {/* Background decorations */}
      <div className="fixed top-0 right-0 w-[500px] h-[500px] bg-purple-200/30 rounded-full blur-[100px] -z-10 pointer-events-none transform translate-x-1/2 -translate-y-1/2"></div>
      <div className="fixed bottom-0 left-0 w-[600px] h-[600px] bg-indigo-200/30 rounded-full blur-[120px] -z-10 pointer-events-none transform -translate-x-1/2 translate-y-1/2"></div>

      {/* Premium Navbar */}
      <nav className="glassmorphism sticky top-0 z-40 supports-backdrop-blur:bg-white/60 w-full border-b border-white/20">
        <div className="w-full px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-20 items-center">
            {/* Logo Section */}
            <div
              className="flex-shrink-0 flex items-center gap-3 cursor-pointer group"
              onClick={() => setView('products')}
            >
              <div className="bg-gradient-to-tr from-indigo-600 to-purple-600 p-2.5 rounded-xl text-white shadow-lg shadow-indigo-200 group-hover:shadow-indigo-300 group-hover:-translate-y-0.5 transition-all duration-300">
                <ShoppingBag className="w-6 h-6" />
              </div>
              <span className="font-extrabold text-2xl tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-indigo-900 via-indigo-700 to-purple-800">
                UCP Store
              </span>
            </div>

            {/* Cart Button */}
            <button
              onClick={() => setView('cart')}
              className="relative group"
            >
              <div className="flex items-center gap-2 font-semibold text-slate-700 bg-white/80 hover:bg-white px-5 py-2.5 rounded-full border border-slate-200/60 shadow-sm hover:shadow-md transition-all duration-300">
                <span>Cart</span>
                {cart.length > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 bg-gradient-to-r from-pink-500 to-rose-500 text-white text-xs font-bold px-2.5 py-1 rounded-full shadow-md transform group-hover:scale-110 transition-transform">
                    {cart.length}
                  </span>
                )}
              </div>
            </button>
          </div>
        </div>
      </nav>

      {/* Main Layout Area */}
      <div className="flex-1 w-full max-w-[1600px] mx-auto flex flex-col lg:flex-row relative z-10 p-4 sm:p-6 lg:p-8 gap-8">

        {/* Main Content Area */}
        <main className={`flex-1 w-full min-w-0 transition-all duration-500 rounded-3xl max-w-6xl mx-auto`}>
          <div className="h-full flex flex-col gap-12">
            {view === 'products' && (
              <>
                <div className="w-full">
                  <ChatWidget inline={true} onCheckoutUpdate={handleAgentCheckoutUpdate} />
                </div>
                <ProductList onAddToCart={handleAddToCart} />
              </>
            )}
            {view === 'cart' && (
              <Cart
                cartItems={cart}
                onProceedToPayment={() => setView('checkout')}
                onBack={() => setView('products')}
                onAddOne={handleAddToCart}
                onRemoveOne={handleRemoveOneFromCart}
                onDelete={handleDeleteFromCart}
              />
            )}
            {view === 'checkout' && (
              <Checkout
                cartItems={cart}
                onCheckoutComplete={handleCheckoutComplete}
                onBack={() => setView('cart')}
              />
            )}
          </div>
        </main>
      </div>
    </div>
  );
}

export default App;

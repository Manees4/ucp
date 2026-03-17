import React, { useState, useEffect } from 'react';
import { ShoppingCart } from 'lucide-react';

export default function ProductList({ onAddToCart }) {
  const [products, setProducts] = useState([]);

  useEffect(() => {
    fetch('http://localhost:8000/api/products')
      .then(res => res.json())
      .then(data => setProducts(data))
      .catch(err => console.error("Error fetching products:", err));
  }, []);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="flex items-center justify-between mb-8">
        <h2 className="text-3xl font-extrabold tracking-tight text-slate-900 bg-clip-text text-transparent bg-gradient-to-r from-slate-900 to-indigo-900">
          Featured Collection
        </h2>
        <div className="h-1 flex-1 bg-gradient-to-r from-indigo-100 to-transparent ml-6 rounded-full"></div>
      </div>

      <div className="grid grid-cols-1 gap-y-10 gap-x-6 sm:grid-cols-2 lg:grid-cols-4 xl:gap-x-8">
        {products.map((product) => (
          <div key={product.id} className="group relative bg-white rounded-2xl p-4 shadow-sm border border-slate-100 hover:shadow-2xl hover:border-indigo-100 transition-all duration-500 flex flex-col transform hover:-translate-y-1">
            <div className="w-full aspect-w-1 aspect-h-1 rounded-xl overflow-hidden bg-gray-50 mb-5 relative">
              <img
                src={product.image}
                alt={product.name}
                className="w-full h-full object-center object-cover transform group-hover:scale-105 transition-transform duration-700 ease-out"
              />
              <div className="absolute inset-0 bg-black/5 opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
            </div>
            
            <div className="flex-1 flex flex-col justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-800 mb-1 group-hover:text-indigo-600 transition-colors">
                  <span aria-hidden="true" className="absolute inset-0" />
                  {product.name}
                </h3>
                <p className="mt-1 text-sm text-slate-500 line-clamp-2 leading-relaxed">{product.description}</p>
              </div>
              
              <div className="mt-6 flex items-center justify-between z-10 relative">
                <p className="text-xl font-extrabold text-slate-900">₹{product.price.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
                <button
                  onClick={(e) => { e.stopPropagation(); onAddToCart(product); }}
                  className="flex items-center justify-center p-3 rounded-xl bg-slate-100 text-slate-700 hover:bg-gradient-to-r hover:from-indigo-600 hover:to-purple-600 hover:text-white hover:shadow-lg hover:shadow-indigo-300 transition-all duration-300 group/btn"
                >
                  <ShoppingCart className="w-5 h-5 group-hover/btn:scale-110 transition-transform" />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

'use client';

import { useState, useEffect, useCallback } from 'react';
import { collection, getDocs, addDoc, updateDoc, deleteDoc, doc } from 'firebase/firestore';
import { db, Producto } from '@/lib/firebase';
import BarcodeScanner from './BarcodeScanner';
import {
  Package, Search, ArrowDownToLine, ArrowUpFromLine, AlertTriangle,
  BarChart3, Bell, Settings, User, Plus, ArrowLeft, Pencil,
  Trash2, Camera, ShieldCheck, Wifi, WifiOff, ChevronRight
} from 'lucide-react';

type Screen = 'splash' | 'login' | 'home' | 'list' | 'detail' | 'form' | 'alerts' | 'reports';

export default function InvenMovilApp({ initialProducts }: { initialProducts: Producto[] }) {
  const [screen, setScreen] = useState<Screen>('splash');
  const [productos, setProductos] = useState<Producto[]>(() => {
    if (initialProducts.length > 0) return initialProducts;
    if (typeof window !== 'undefined') {
      const cached = localStorage.getItem('invenmovil_cache');
      if (cached) return JSON.parse(cached);
    }
    return [];
  });
  const [selectedProduct, setSelectedProduct] = useState<Producto | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [showScanner, setShowScanner] = useState(false);
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('Todos');

  const [formData, setFormData] = useState({
    nombre: '',
    codigo_barras: '',
    categoria: 'Bebidas',
    precio_compra: '',
    precio_venta: '',
    existencia_actual: '10',
    nivel_minimo: '5',
    descripcion: '',
  });

  const fetchProducts = useCallback(async () => {
    if (!navigator.onLine) return;
    const snapshot = await getDocs(collection(db, 'productos'));
    const data: Producto[] = snapshot.docs.map((d) => ({
      id_producto: d.id,
      ...(d.data() as Omit<Producto, 'id_producto'>),
    }));
    setProductos(data);
    localStorage.setItem('invenmovil_cache', JSON.stringify(data));
  }, []);

  useEffect(() => {
    if (screen === 'splash') {
      const timer = setTimeout(() => setScreen('login'), 2000);
      return () => clearTimeout(timer);
    }
  }, [screen]);

  useEffect(() => {
    if (initialProducts.length > 0) {
      localStorage.setItem('invenmovil_cache', JSON.stringify(initialProducts));
    }

    const handleOnline = () => {
      setIsOnline(true);
      fetchProducts();
    };
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [initialProducts, fetchProducts]);

  const requestNotificationPermission = async () => {
    if ('Notification' in window && Notification.permission === 'default') {
      await Notification.requestPermission();
    }
  };

  const triggerLowStockNotification = async (prod: Producto, nuevoStock: number) => {
    if ('Notification' in window && nuevoStock <= prod.nivel_minimo) { if (Notification.permission !== 'granted') await Notification.requestPermission(); if (Notification.permission === 'granted')
      new Notification('Alerta de Stock Bajo - InvenMóvil', {
        body: `${prod.nombre} tiene solo ${nuevoStock} unidades (mínimo: ${prod.nivel_minimo}).`,
      });
    }
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      nombre: formData.nombre,
      codigo_barras: formData.codigo_barras,
      categoria: formData.categoria,
      precio_compra: Number(formData.precio_compra),
      precio_venta: Number(formData.precio_venta),
      existencia_actual: Number(formData.existencia_actual),
      nivel_minimo: Number(formData.nivel_minimo),
      descripcion: formData.descripcion,
      ultima_modificacion: new Date().toISOString(),
    };

    if (isOnline) {
      if (isEditing && selectedProduct) {
        await updateDoc(doc(db, 'productos', selectedProduct.id_producto), payload);
      } else {
        await addDoc(collection(db, 'productos'), payload);
      }
      await fetchProducts();
    } else {
      const updated = isEditing && selectedProduct
        ? productos.map((p) => (p.id_producto === selectedProduct.id_producto ? { ...p, ...payload } : p))
        : [...productos, { ...payload, id_producto: String(Date.now()) }];
      setProductos(updated);
      localStorage.setItem('invenmovil_cache', JSON.stringify(updated));
    }
    setScreen('list');
  };

  const handleStockChange = async (delta: number) => {
    if (!selectedProduct) return;
    const nuevoStock = Math.max(0, selectedProduct.existencia_actual + delta);

    if (isOnline) {
      await updateDoc(doc(db, 'productos', selectedProduct.id_producto), {
        existencia_actual: nuevoStock,
        ultima_modificacion: new Date().toISOString(),
      });
      await fetchProducts();
    } else {
      const updated = productos.map((p) =>
        p.id_producto === selectedProduct.id_producto ? { ...p, existencia_actual: nuevoStock } : p
      );
      setProductos(updated);
      localStorage.setItem('invenmovil_cache', JSON.stringify(updated));
    }

    setSelectedProduct({ ...selectedProduct, existencia_actual: nuevoStock });
    if (delta < 0) triggerLowStockNotification(selectedProduct, nuevoStock);
  };

  const handleDeleteProduct = async () => {
    if (!selectedProduct) return;
    if (isOnline) {
      await deleteDoc(doc(db, 'productos', selectedProduct.id_producto));
      await fetchProducts();
    } else {
      const updated = productos.filter((p) => p.id_producto !== selectedProduct.id_producto);
      setProductos(updated);
      localStorage.setItem('invenmovil_cache', JSON.stringify(updated));
    }
    setShowDeleteModal(false);
    setSelectedProduct(null);
    setScreen('list');
  };

  const openCreateForm = () => {
    setIsEditing(false);
    setFormData({
      nombre: '',
      codigo_barras: '',
      categoria: 'Bebidas',
      precio_compra: '',
      precio_venta: '',
      existencia_actual: '10',
      nivel_minimo: '5',
      descripcion: '',
    });
    setScreen('form');
  };

  const openEditForm = (prod: Producto) => {
    setIsEditing(true);
    setSelectedProduct(prod);
    setFormData({
      nombre: prod.nombre,
      codigo_barras: prod.codigo_barras,
      categoria: prod.categoria,
      precio_compra: String(prod.precio_compra),
      precio_venta: String(prod.precio_venta),
      existencia_actual: String(prod.existencia_actual),
      nivel_minimo: String(prod.nivel_minimo),
      descripcion: prod.descripcion || '',
    });
    setScreen('form');
  };

  const lowStockProducts = productos.filter((p) => p.existencia_actual <= p.nivel_minimo);
  const filteredProducts = productos.filter((p) => {
    const matchesCat = selectedCategory === 'Todos' || p.categoria === selectedCategory;
    const matchesText =
      p.nombre.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.codigo_barras.includes(searchQuery);
    return matchesCat && matchesText;
  });

  if (screen === 'splash') {
    return (
      <div
        onClick={() => setScreen('login')}
        className="flex min-h-screen cursor-pointer flex-col items-center justify-between bg-gradient-to-b from-[#2E7D32] to-[#1B5E20] p-8 text-white"
      >
        <div />
        <div className="flex flex-col items-center">
          <div className="mb-6 flex h-28 w-28 items-center justify-center rounded-full bg-white shadow-lg">
            <Package className="h-14 w-14 text-[#2E7D32]" strokeWidth={1.75} />
          </div>
          <h1 className="text-3xl font-bold tracking-tight">InvenMovil</h1>
          <p className="mt-2 text-sm text-green-100">Gestión inteligente</p>
        </div>
        <div className="flex gap-2">
          <span className="h-2 w-2 rounded-full bg-white" />
          <span className="h-2 w-2 rounded-full bg-white/40" />
          <span className="h-2 w-2 rounded-full bg-white/40" />
        </div>
      </div>
    );
  }

  if (screen === 'login') {
    return (
      <div className="flex min-h-screen flex-col justify-between bg-white p-8">
        <div className="mt-8 flex flex-col items-center">
          <div className="flex h-20 w-20 items-center justify-center rounded-full bg-green-50">
            <Package className="h-10 w-10 text-[#2E7D32]" />
          </div>
          <span className="mt-2 font-bold text-[#2E7D32]">InvenMovil</span>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            requestNotificationPermission();
            setScreen('home');
          }}
          className="space-y-4"
        >
          <div>
            <h2 className="text-2xl font-bold text-gray-900">Bienvenido</h2>
            <p className="mt-1 text-sm text-gray-500">
              Ingresa tus datos para continuar con la gestión de tu inventario.
            </p>
          </div>

          <input
            type="text"
            defaultValue="juan.tienda"
            placeholder="Usuario"
            required
            className="w-full rounded-xl border border-gray-200 px-4 py-3 text-sm focus:border-[#2E7D32] focus:outline-none"
          />
          <input
            type="password"
            defaultValue="123456"
            placeholder="Contraseña"
            required
            className="w-full rounded-xl border border-gray-200 px-4 py-3 text-sm focus:border-[#2E7D32] focus:outline-none"
          />

          <button
            type="submit"
            className="w-full rounded-xl bg-[#2E7D32] py-3.5 font-semibold text-white shadow-md transition hover:bg-[#1B5E20]"
          >
            Iniciar sesión
          </button>

          <p className="text-center text-xs font-medium text-[#2E7D32]">¿Olvidaste contraseña?</p>
        </form>

        <div className="flex items-center justify-center gap-1.5 text-xs text-gray-400">
          <ShieldCheck className="h-4 w-4 text-[#2E7D32]" />
          <span>Tus datos están protegidos</span>
        </div>
      </div>
    );
  }

  if (screen === 'home') {
    return (
      <div className="min-h-screen bg-gray-50 pb-8">
        <div className="flex items-center justify-between bg-[#2E7D32] px-5 py-4 text-white">
          <div className="flex items-center gap-2">
            {isOnline ? <Wifi className="h-4 w-4 text-green-200" /> : <WifiOff className="h-4 w-4 text-amber-300" />}
            <span className="text-xs text-green-100">{isOnline ? 'En línea' : 'Modo Offline'}</span>
          </div>
          <h1 className="text-lg font-bold">InvenMovil</h1>
          <div className="flex items-center gap-3">
            <button onClick={() => setScreen('alerts')} className="relative">
              <Bell className="h-5 w-5" />
              {lowStockProducts.length > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-amber-400 text-[10px] font-bold text-gray-900">
                  {lowStockProducts.length}
                </span>
              )}
            </button>
            <button onClick={() => setScreen('login')} title="Cerrar sesión"><Settings className="h-5 w-5" /></button>
          </div>
        </div>

        <div className="space-y-5 p-5">
          <div className="flex items-center justify-between rounded-2xl bg-green-50 p-4">
            <div>
              <h2 className="text-xl font-bold text-gray-900">Hola, Juan</h2>
              <p className="text-xs text-gray-600">Tu inventario está al día</p>
            </div>
            <div className="flex h-11 w-11 items-center justify-center rounded-full border border-green-200 bg-white text-[#2E7D32]">
              <User className="h-6 w-6" />
            </div>
          </div>

          <div>
            <div className="mb-3 flex items-center justify-between">
              <h3 className="font-bold text-gray-800">Accesos rápidos</h3>
              <span className="text-xs text-gray-500">{productos.length} productos</span>
            </div>

            <div className="grid grid-cols-2 gap-3.5">
              <button
                onClick={() => setScreen('list')}
                className="relative flex flex-col items-center justify-center rounded-2xl bg-white p-5 shadow-sm transition hover:shadow-md"
              >
                <span className="absolute right-8 top-4 rounded-full bg-[#2E7D32] px-2 py-0.5 text-[10px] font-bold text-white">
                  {productos.length}
                </span>
                <div className="mb-2 flex h-12 w-12 items-center justify-center rounded-xl bg-green-50 text-[#2E7D32]">
                  <Package className="h-6 w-6" />
                </div>
                <span className="text-sm font-semibold text-gray-800">Productos</span>
              </button>

              <button
                onClick={() => setScreen('list')}
                className="flex flex-col items-center justify-center rounded-2xl bg-white p-5 shadow-sm transition hover:shadow-md"
              >
                <div className="mb-2 flex h-12 w-12 items-center justify-center rounded-xl bg-green-50 text-[#2E7D32]">
                  <Search className="h-6 w-6" />
                </div>
                <span className="text-sm font-semibold text-gray-800">Buscar</span>
              </button>

              <button
                onClick={() => setScreen('list')}
                className="flex flex-col items-center justify-center rounded-2xl bg-white p-5 shadow-sm transition hover:shadow-md"
              >
                <div className="mb-2 flex h-12 w-12 items-center justify-center rounded-xl bg-green-50 text-[#2E7D32]">
                  <ArrowDownToLine className="h-6 w-6" />
                </div>
                <span className="text-sm font-semibold text-gray-800">Entradas</span>
              </button>

              <button
                onClick={() => setScreen('list')}
                className="flex flex-col items-center justify-center rounded-2xl bg-white p-5 shadow-sm transition hover:shadow-md"
              >
                <div className="mb-2 flex h-12 w-12 items-center justify-center rounded-xl bg-green-50 text-[#2E7D32]">
                  <ArrowUpFromLine className="h-6 w-6" />
                </div>
                <span className="text-sm font-semibold text-gray-800">Salidas</span>
              </button>

              <button
                onClick={() => setScreen('alerts')}
                className="relative flex flex-col items-center justify-center rounded-2xl bg-white p-5 shadow-sm transition hover:shadow-md"
              >
                {lowStockProducts.length > 0 && (
                  <span className="absolute right-8 top-4 rounded-full bg-amber-400 px-2 py-0.5 text-[10px] font-bold text-gray-900">
                    {lowStockProducts.length}
                  </span>
                )}
                <div className="mb-2 flex h-12 w-12 items-center justify-center rounded-xl bg-green-50 text-[#2E7D32]">
                  <AlertTriangle className="h-6 w-6" />
                </div>
                <span className="text-sm font-semibold text-gray-800">Alertas</span>
              </button>

              <button
                onClick={() => setScreen('reports')}
                className="flex flex-col items-center justify-center rounded-2xl bg-white p-5 shadow-sm transition hover:shadow-md"
              >
                <div className="mb-2 flex h-12 w-12 items-center justify-center rounded-xl bg-green-50 text-[#2E7D32]">
                  <BarChart3 className="h-6 w-6" />
                </div>
                <span className="text-sm font-semibold text-gray-800">Reportes</span>
              </button>
            </div>
          </div>

          {lowStockProducts.length > 0 && (
            <button
              onClick={() => setScreen('alerts')}
              className="flex w-full items-center justify-between rounded-2xl border border-amber-200 bg-amber-50 p-4 text-left"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-amber-100 text-amber-600">
                  <AlertTriangle className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-bold text-gray-900">
                    {lowStockProducts.length} productos con stock bajo
                  </p>
                  <p className="text-xs text-gray-600">Revisa tus alertas de reposición</p>
                </div>
              </div>
              <ChevronRight className="h-5 w-5 text-gray-400" />
            </button>
          )}
        </div>
      </div>
    );
  }

  if (screen === 'list' || screen === 'alerts') {
    const displayedList = screen === 'alerts' ? lowStockProducts : filteredProducts;

    return (
      <div className="min-h-screen bg-gray-50 pb-8">
        <div className="flex items-center justify-between bg-[#43A047] px-5 py-4 text-white">
          <div className="flex items-center gap-3">
            <button onClick={() => setScreen('home')}>
              <ArrowLeft className="h-6 w-6" />
            </button>
            <h1 className="text-xl font-bold">
              {screen === 'alerts' ? 'Alertas de Stock Bajo' : 'Productos'}
            </h1>
          </div>
          <button
            onClick={openCreateForm}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-[#2E7D32] shadow"
          >
            <Plus className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 p-4">
          <div className="relative">
            <Search className="absolute left-3.5 top-3 h-4 w-4 text-gray-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar producto o código..."
              className="w-full rounded-full border border-gray-200 bg-white py-2.5 pl-10 pr-4 text-sm focus:border-[#2E7D32] focus:outline-none"
            />
          </div>

          {screen === 'list' && (
            <div className="flex gap-2 overflow-x-auto pb-1">
              {['Todos', 'Bebidas', 'Snacks', 'Lácteos'].map((cat) => (
                <button
                  key={cat}
                  onClick={() => setSelectedCategory(cat)}
                  className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${ selectedCategory === cat ? 'bg-[#43A047] text-white' : 'border border-gray-200 bg-white text-gray-600' }`} > {cat} </button> ))} </div> )}  <div className="space-y-3"> {displayedList.length === 0 && ( <p className="py-8 text-center text-sm text-gray-400"> No hay productos registrados. Toca el botón + para agregar uno. </p> )} {displayedList.map((prod) => { const isLow = prod.existencia_actual <= prod.nivel_minimo; return ( <div key={prod.id_producto} onClick={() => { setSelectedProduct(prod); setScreen('detail'); }} className="flex cursor-pointer items-center justify-between rounded-2xl bg-white p-4 shadow-sm transition hover:shadow-md" > <div> <h3 className="font-bold text-gray-900">{prod.nombre}</h3> <div className="mt-1 flex items-center gap-2"> <span className="rounded bg-gray-100 px-2 py-0.5 text-[11px] text-gray-600"> {prod.categoria} </span> <span className="text-sm font-bold text-[#2E7D32]"> ${Number(prod.precio_venta).toFixed(1)} </span> </div> <div className="mt-1.5 flex items-center gap-1.5 text-xs text-gray-500"> <span className={`h-2 w-2 rounded-full ${isLow ? 'bg-amber-500' : 'bg-green-500'}`} />
                      <span>{prod.existencia_actual} unidades</span>
                    </div>
                  </div>
                  <ChevronRight className="h-5 w-5 text-gray-400" />
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  if (screen === 'detail' && selectedProduct) {
    return (
      <div className="min-h-screen bg-white p-5">
        <div className="mb-6 flex items-center justify-between">
          <button
            onClick={() => setScreen('list')}
            className="flex items-center gap-2 font-semibold text-gray-800"
          >
            <ArrowLeft className="h-5 w-5" />
            <span>Detalle</span>
          </button>
          <button onClick={() => openEditForm(selectedProduct)} className="text-[#2E7D32]">
            <Pencil className="h-5 w-5" />
          </button>
        </div>

        <h2 className="text-2xl font-bold text-gray-900">{selectedProduct.nombre}</h2>
        <div className="mt-2 flex items-center gap-2">
          <span className="rounded-md bg-green-50 px-2.5 py-1 text-xs font-medium text-[#2E7D32]">
            {selectedProduct.categoria}
          </span>
          <span className="text-xs text-gray-400">|||| {selectedProduct.codigo_barras}</span>
        </div>

        <div className="mt-6 space-y-4 rounded-2xl bg-gray-50 p-5">
          <div className="flex justify-between text-sm">
            <span className="text-gray-500">Precio de Compra</span>
            <span className="font-bold text-gray-900">${Number(selectedProduct.precio_compra).toFixed(1)}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-gray-500">Precio de Venta</span>
            <span className="font-bold text-gray-900">${Number(selectedProduct.precio_venta).toFixed(1)}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-gray-500">Stock Actual</span>
            <span className={`font-bold ${selectedProduct.existencia_actual <= selectedProduct.nivel_minimo ? 'text-amber-600' : 'text-[#2E7D32]'}`}>{selectedProduct.existencia_actual} unidades {selectedProduct.existencia_actual <= selectedProduct.nivel_minimo && '(Stock bajo)'}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-gray-500">Stock Mínimo</span>
            <span className="font-bold text-gray-900">{selectedProduct.nivel_minimo} unidades</span>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-3">
          <button
            onClick={() => handleStockChange(1)}
            className="flex items-center justify-center gap-2 rounded-xl bg-[#43A047] py-3.5 font-semibold text-white shadow"
          >
            <Plus className="h-5 w-5" />
            <span>Entrada</span>
          </button>
          <button
            onClick={() => handleStockChange(-1)}
            className="flex items-center justify-center gap-2 rounded-xl bg-[#FB8C00] py-3.5 font-semibold text-white shadow"
          >
            <span>- Salida</span>
          </button>
        </div>

        <button
          onClick={() => setShowDeleteModal(true)}
          className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl border border-red-200 py-3.5 text-sm font-semibold text-red-600"
        >
          <Trash2 className="h-4 w-4" />
          <span>Eliminar producto</span>
        </button>

        {showDeleteModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-5">
            <div className="w-full max-w-xs rounded-3xl bg-white p-6 text-center shadow-xl">
              <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-amber-50 text-amber-500">
                <AlertTriangle className="h-6 w-6" />
              </div>
              <h3 className="text-lg font-bold text-gray-900">¿Eliminar producto?</h3>
              <p className="mt-1 text-sm text-gray-600">{selectedProduct.nombre}</p>
              <p className="mt-1 text-xs text-red-500">Esta acción no se puede deshacer</p>
              <div className="mt-5 grid grid-cols-2 gap-3">
                <button
                  onClick={() => setShowDeleteModal(false)}
                  className="rounded-xl bg-gray-100 py-2.5 text-sm font-semibold text-gray-700"
                >
                  Cancelar
                </button>
                <button
                  onClick={handleDeleteProduct}
                  className="rounded-xl bg-red-500 py-2.5 text-sm font-semibold text-white"
                >
                  Eliminar
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  if (screen === 'form') {
    return (
      <div className="min-h-screen bg-white p-5">
        <div className="mb-5 flex items-center gap-3">
          <button onClick={() => setScreen('list')}>
            <ArrowLeft className="h-6 w-6 text-gray-800" />
          </button>
          <h1 className="text-xl font-bold text-gray-900">
            {isEditing ? 'Editar Producto' : 'Nuevo Producto'}
          </h1>
        </div>

        <form onSubmit={handleSaveProduct} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-gray-600">Nombre del producto</label>
            <input
              type="text"
              required
              placeholder="Ej. Yogurt Griego Fresa"
              value={formData.nombre}
              onChange={(e) => setFormData({ ...formData, nombre: e.target.value })}
              className="w-full rounded-xl border border-gray-200 px-3.5 py-2.5 text-sm"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-gray-600">Código de barras (Cámara)</label>
            <div className="flex items-center rounded-xl border border-gray-200 pr-2">
              <input
                type="text"
                required
                placeholder="750102541285"
                value={formData.codigo_barras}
                onChange={(e) => setFormData({ ...formData, codigo_barras: e.target.value })}
                className="w-full rounded-xl px-3.5 py-2.5 text-sm focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowScanner(true)}
                className="rounded-lg bg-green-50 p-2 text-[#2E7D32]"
                title="Escanear con cámara"
              >
                <Camera className="h-5 w-5" />
              </button>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-gray-600">Categoría</label>
            <select
              value={formData.categoria}
              onChange={(e) => setFormData({ ...formData, categoria: e.target.value })}
              className="w-full rounded-xl border border-gray-200 bg-white px-3.5 py-2.5 text-sm"
            >
              <option value="Bebidas">Bebidas</option>
              <option value="Snacks">Snacks</option>
              <option value="Lácteos">Lácteos</option>
              <option value="Abarrotes">Abarrotes</option>
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-gray-600">Precio de compra</label>
              <input
                type="number"
                step="0.01"
                min="0"
                required
                value={formData.precio_compra}
                onChange={(e) => setFormData({ ...formData, precio_compra: e.target.value })}
                className="w-full rounded-xl border border-gray-200 px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-gray-600">Precio de venta</label>
              <input
                type="number"
                step="0.01"
                min="0"
                required
                value={formData.precio_venta}
                onChange={(e) => setFormData({ ...formData, precio_venta: e.target.value })}
                className="w-full rounded-xl border border-gray-200 px-3.5 py-2.5 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-gray-600">Stock actual</label>
              <input
                type="number"
                min="0"
                required
                value={formData.existencia_actual}
                onChange={(e) => setFormData({ ...formData, existencia_actual: e.target.value })}
                className="w-full rounded-xl border border-gray-200 px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-gray-600">Stock mínimo</label>
              <input
                type="number"
                min="0"
                required
                value={formData.nivel_minimo}
                onChange={(e) => setFormData({ ...formData, nivel_minimo: e.target.value })}
                className="w-full rounded-xl border border-gray-200 px-3.5 py-2.5 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-gray-600">Descripción</label>
            <textarea
              rows={3}
              value={formData.descripcion}
              onChange={(e) => setFormData({ ...formData, descripcion: e.target.value })}
              className="w-full rounded-xl border border-gray-200 px-3.5 py-2.5 text-sm"
            />
          </div>

          <button
            type="submit"
            className="w-full rounded-xl bg-[#43A047] py-3.5 font-semibold text-white shadow-md"
          >
            {isEditing ? 'Actualizar' : 'Guardar'}
          </button>
        </form>

        {showScanner && (
          <BarcodeScanner
            onScan={(code) => {
              setFormData({ ...formData, codigo_barras: code });
              setShowScanner(false);
            }}
            onClose={() => setShowScanner(false)}
          />
        )}
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 p-5">
      <div className="mb-5 flex items-center gap-3">
        <button onClick={() => setScreen('home')}>
          <ArrowLeft className="h-6 w-6" />
        </button>
        <h1 className="text-xl font-bold">Reportes de Inventario</h1>
      </div>
      <div className="space-y-3 rounded-2xl bg-white p-5 shadow-sm">
        <p className="text-sm text-gray-600">
          Total de productos registrados: <strong>{productos.length}</strong>
        </p>
        <p className="text-sm text-gray-600">
          Unidades totales en existencia:{' '}
          <strong>{productos.reduce((acc, p) => acc + p.existencia_actual, 0)}</strong>
        </p>
        <p className="text-sm text-amber-600">
          Productos en alerta de reposición: <strong>{lowStockProducts.length}</strong>
        </p>
      </div>
    </div>
  );
}



import { collection, getDocs } from 'firebase/firestore';
import { db, Producto } from '@/lib/firebase';
import InvenMovilApp from '@/components/InvenMovilApp';

export default async function HomePage() {
  let initialProducts: Producto[] = [];
  try {
    const snapshot = await getDocs(collection(db, 'productos'));
    initialProducts = snapshot.docs.map((doc) => ({
      id_producto: doc.id,
      ...(doc.data() as Omit<Producto, 'id_producto'>),
    }));
  } catch (error) {
    console.error('Error SSR Firestore:', error);
  }

  return <InvenMovilApp initialProducts={initialProducts} />;
}

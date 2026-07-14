import { FileQuestion } from 'lucide-react';
import { Link } from 'react-router-dom';

export function NotFoundPage() {
  return (
    <main className="not-found-page">
      <FileQuestion size={30} />
      <h1>Halaman tidak ditemukan</h1>
      <p>Kembali ke daftar proyek untuk melanjutkan analisis.</p>
      <Link className="button button--primary button--medium" to="/">Buka daftar proyek</Link>
    </main>
  );
}

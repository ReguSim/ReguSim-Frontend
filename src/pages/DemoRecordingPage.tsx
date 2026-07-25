import { useState } from 'react';
import {
  ArrowRight,
  Clapperboard,
  FileChartColumnIncreasing,
  FolderPlus,
  Network,
  PlayCircle,
  RefreshCcw,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { DEMO_PROJECT_ID } from '../api/demoFixtures';
import { useReguSim } from '../app/useReguSim';
import { AppTopbar } from '../components/AppTopbar';
import { Button } from '../components/Button';
import { GlobalFeedback } from '../components/GlobalFeedback';

interface DemoScene {
  title: string;
  description: string;
  caption: string;
  path: string;
  icon: typeof PlayCircle;
}

const demoScenes: DemoScene[] = [
  {
    title: 'Quick Simulation',
    description: 'Tunjukkan regulasi fokus, scope otomatis, kewajiban, dan satu tombol untuk mulai menjalankan model.',
    caption: 'Scene 1 · Persiapan otomatis',
    path: `/projects/${DEMO_PROJECT_ID}/quick`,
    icon: PlayCircle,
  },
  {
    title: 'Ringkasan eksekutif',
    description: 'Tampilkan pihak yang paling terdampak, risiko koordinasi, kewajiban penting, dan langkah review berikutnya.',
    caption: 'Scene 2 · Hasil model',
    path: `/projects/${DEMO_PROJECT_ID}/report`,
    icon: FileChartColumnIncreasing,
  },
  {
    title: 'Peta hubungan entitas',
    description: 'Perlihatkan relasi antarlembaga dan aktor, lalu buka detail evidence saat dibutuhkan.',
    caption: 'Scene 3 · Graph & sumber',
    path: `/projects/${DEMO_PROJECT_ID}/graph`,
    icon: Network,
  },
];

const primaryDemoScene = demoScenes[0]!;

export function DemoRecordingPage() {
  const navigate = useNavigate();
  const { activateDemo, isDemo } = useReguSim();
  const [isActivating, setIsActivating] = useState(false);

  const openScene = async (path: string) => {
    if (!isDemo) {
      setIsActivating(true);
      try {
        await activateDemo();
      } finally {
        setIsActivating(false);
      }
    }
    void navigate(path);
  };

  const resetDemo = async () => {
    setIsActivating(true);
    try {
      await activateDemo();
      void navigate('/showcase');
    } finally {
      setIsActivating(false);
    }
  };

  return (
    <div className="app-shell demo-studio-shell">
      <AppTopbar />
      <GlobalFeedback />
      <main className="demo-studio">
        <section className="demo-studio__hero">
          <div>
            <p className="eyebrow"><Clapperboard size={15} /> Scenario briefing</p>
            <h1>ReguSim siap dipresentasikan.</h1>
            <p>
              Gunakan tiga scene di bawah untuk video walkthrough yang ringkas: persiapan, dampak,
              dan hubungan entitas dalam satu alur yang konsisten.
            </p>
          </div>
          <div className="demo-studio__hero-actions">
            <Button
              variant="primary"
              icon={<PlayCircle size={18} />}
              disabled={isActivating}
              onClick={() => void openScene(primaryDemoScene.path)}
            >
              {isActivating ? 'Menyiapkan ruang kerja…' : 'Mulai Quick Simulation'}
            </Button>
            {isDemo && (
              <Button
                variant="secondary"
                icon={<RefreshCcw size={17} />}
                disabled={isActivating}
                onClick={() => void resetDemo()}
              >
                Muat ulang skenario
              </Button>
            )}
          </div>
        </section>

        <section className="demo-studio__boundary" role="note">
          <ShieldCheck size={20} />
          <div>
            <strong>Scenario exploration</strong>
            <p>Posisi, risiko, dan relasi adalah keluaran model untuk kebutuhan review - bukan tanggapan resmi institusi.</p>
          </div>
        </section>

        <section className="demo-studio__creation-preview" aria-labelledby="project-preview-title">
          <div className="demo-studio__creation-copy">
            <p className="eyebrow"><FolderPlus size={15} /> Ruang lingkup proyek</p>
            <h2 id="project-preview-title">Siapkan proyek dalam satu layar</h2>
            <p>
              Contoh pengisian ini menunjukkan informasi yang dibutuhkan sebelum analisis dimulai.
              Pratinjau ini tidak membuat atau menyimpan proyek baru.
            </p>
            <div className="demo-studio__creation-facts" aria-label="Informasi yang disiapkan otomatis">
              <span>Baseline terikat otomatis</span>
              <span>2 sumber evidence ditinjau</span>
              <span>Scope entitas dipilih otomatis</span>
            </div>
          </div>
          <div className="demo-studio__creation-form" aria-label="Pratinjau pengisian proyek">
            <div className="demo-studio__creation-field demo-studio__creation-field--wide">
              <small>Nama proyek</small>
              <strong>Pelaporan Insiden Layanan Digital</strong>
            </div>
            <div className="demo-studio__creation-field">
              <small>Regulasi fokus</small>
              <strong>Pedoman pelaporan insiden siber</strong>
            </div>
            <div className="demo-studio__creation-field">
              <small>Pertanyaan kebijakan</small>
              <strong>Kesiapan koordinasi pelaporan</strong>
            </div>
            <div className="demo-studio__creation-footer">
              <span>Evidence dan scope siap ditampilkan</span>
              <Button
                variant="primary"
                icon={<ArrowRight size={17} />}
                disabled={isActivating}
                onClick={() => void openScene(demoScenes[2]!.path)}
              >
                Lihat Entity Graph
              </Button>
            </div>
          </div>
        </section>

        <section className="demo-studio__storyboard" aria-labelledby="demo-storyboard-title">
          <div className="demo-studio__section-heading">
            <div>
              <p className="eyebrow">Storyboard video</p>
              <h2 id="demo-storyboard-title">Pilih scene untuk walkthrough</h2>
            </div>
            <span><Sparkles size={16} /> Satu narasi untuk seluruh scene</span>
          </div>
          <div className="demo-studio__scene-grid">
            {demoScenes.map((scene, index) => {
              const Icon = scene.icon;
              return (
                <button
                  key={scene.title}
                  type="button"
                  aria-label={scene.title}
                  className="demo-scene"
                  disabled={isActivating}
                  onClick={() => void openScene(scene.path)}
                >
                  <span className="demo-scene__number">0{index + 1}</span>
                  <span className="demo-scene__icon"><Icon size={23} /></span>
                  <small>{scene.caption}</small>
                  <strong>{scene.title}</strong>
                  <p>{scene.description}</p>
                  <span className="demo-scene__action">Buka scene <ArrowRight size={16} /></span>
                </button>
              );
            })}
          </div>
        </section>

        <section className="demo-studio__flow" aria-labelledby="recording-flow-title">
          <div className="demo-studio__section-heading">
            <div>
              <p className="eyebrow">Run of show</p>
              <h2 id="recording-flow-title">Alur presentasi 45 detik</h2>
            </div>
            <span><Sparkles size={16} /> Fokus pada keputusan, bukan konfigurasi</span>
          </div>
          <ol>
            <li><time>00–05</time><span><strong>Ruang lingkup proyek</strong> — perlihatkan contoh input tanpa membuat proyek baru.</span></li>
            <li><time>05–12</time><span><strong>Entity Graph</strong> — tampilkan koordinasi OJK, BI, PPATK, LPS, Komdigi, dan pelaku industri.</span></li>
            <li><time>12–17</time><span><strong>Detail entitas</strong> — buka evidence dan area koordinasi untuk satu pihak prioritas.</span></li>
            <li><time>17–25</time><span><strong>Quick Simulation</strong> — regulasi fokus, scope otomatis, dan satu aksi utama.</span></li>
            <li><time>25–32</time><span><strong>Hasil simulasi</strong> — tunjukkan kondisi model untuk setiap entitas.</span></li>
            <li><time>32–39</time><span><strong>Ringkasan eksekutif</strong> — prioritas review, kewajiban, dan tindak lanjut.</span></li>
            <li><time>39–45</time><span><strong>Impact Brief PDF</strong> — unduh lalu cek RIA yang siap dibagikan.</span></li>
          </ol>
        </section>

        <section className="demo-studio__takeaways" aria-label="Cakupan skenario">
          <article><strong>2</strong><span>sumber evidence terhubung</span></article>
          <article><strong>200</strong><span>run model yang konsisten</span></article>
          <article><strong>8</strong><span>entitas dengan kondisi terpetakan</span></article>
        </section>
      </main>
    </div>
  );
}

from pathlib import Path

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.pdfbase.pdfmetrics import stringWidth
from reportlab.pdfgen import canvas
from reportlab.platypus import Paragraph


ROOT = Path(__file__).resolve().parents[2]
OUTPUTS = (
    ROOT / "output/pdf/ReguSim-Impact-Brief-2026.pdf",
    ROOT / "ReguSim-Frontend/public/ReguSim-Impact-Brief-2026.pdf",
)
PAGE_WIDTH, PAGE_HEIGHT = A4
MARGIN = 18 * mm

FOREST = colors.HexColor("#123F36")
GREEN = colors.HexColor("#337E69")
MINT = colors.HexColor("#E8F3EE")
GOLD = colors.HexColor("#B8832D")
GOLD_LIGHT = colors.HexColor("#F7ECD6")
INK = colors.HexColor("#17312C")
MUTED = colors.HexColor("#5C6D67")
LINE = colors.HexColor("#D5E2DC")
BLUE = colors.HexColor("#2D668F")
CARD_DETAIL = ParagraphStyle(
    "CardDetail",
    parent=getSampleStyleSheet()["BodyText"],
    fontName="Helvetica",
    fontSize=7.3,
    leading=9.3,
    textColor=INK,
)


def paragraph(c: canvas.Canvas, text: str, x: float, top: float, width: float, style: ParagraphStyle) -> float:
    block = Paragraph(text, style)
    _, height = block.wrap(width, PAGE_HEIGHT)
    block.drawOn(c, x, top - height)
    return height


def round_rect(c: canvas.Canvas, x: float, y: float, width: float, height: float, fill: colors.Color, stroke: colors.Color | None = None, radius: float = 4 * mm) -> None:
    c.setFillColor(fill)
    c.setStrokeColor(stroke or fill)
    c.roundRect(x, y, width, height, radius, fill=1, stroke=1 if stroke else 0)


def footer(c: canvas.Canvas, page: int) -> None:
    c.setStrokeColor(LINE)
    c.line(MARGIN, 13 * mm, PAGE_WIDTH - MARGIN, 13 * mm)
    c.setFillColor(MUTED)
    c.setFont("Helvetica", 7.5)
    c.drawString(MARGIN, 8.5 * mm, "ReguSim - Scenario Impact Brief")
    c.drawRightString(PAGE_WIDTH - MARGIN, 8.5 * mm, f"Halaman {page} dari 2")
    c.setFont("Helvetica-Oblique", 6.8)
    c.drawCentredString(PAGE_WIDTH / 2, 4.7 * mm, "Keluaran model untuk kebutuhan review - bukan tanggapan resmi institusi.")


def metric_card(c: canvas.Canvas, x: float, y: float, width: float, label: str, value: str, detail: str, accent: colors.Color) -> None:
    height = 35 * mm
    round_rect(c, x, y, width, height, colors.white, LINE)
    c.setFillColor(accent)
    c.roundRect(x, y + height - 4 * mm, width, 4 * mm, 2 * mm, fill=1, stroke=0)
    c.setFillColor(MUTED)
    c.setFont("Helvetica-Bold", 7.5)
    c.drawString(x + 4 * mm, y + height - 10 * mm, label.upper())
    c.setFillColor(INK)
    c.setFont("Helvetica-Bold", 20)
    c.drawString(x + 4 * mm, y + height - 20 * mm, value)
    paragraph(c, detail, x + 4 * mm, y + 13 * mm, width - 8 * mm, CARD_DETAIL)


def page_one(c: canvas.Canvas) -> None:
    styles = getSampleStyleSheet()
    styles.add(ParagraphStyle(name="Lead", parent=styles["BodyText"], fontName="Helvetica", fontSize=10, leading=15, textColor=MUTED))
    styles.add(ParagraphStyle(name="BodySmall", parent=styles["BodyText"], fontName="Helvetica", fontSize=8.5, leading=12, textColor=INK))

    c.setFillColor(FOREST)
    c.rect(0, PAGE_HEIGHT - 48 * mm, PAGE_WIDTH, 48 * mm, fill=1, stroke=0)
    c.setFillColor(colors.white)
    c.setFont("Helvetica-Bold", 15)
    c.drawString(MARGIN, PAGE_HEIGHT - 18 * mm, "ReguSim")
    c.setFillColor(colors.HexColor("#B9DDCF"))
    c.setFont("Helvetica-Bold", 7.5)
    c.drawString(MARGIN, PAGE_HEIGHT - 24 * mm, "REGULATION IMPACT SIMULATOR")
    round_rect(c, PAGE_WIDTH - MARGIN - 47 * mm, PAGE_HEIGHT - 27 * mm, 47 * mm, 10 * mm, colors.HexColor("#235D50"))
    c.setFillColor(colors.white)
    c.setFont("Helvetica-Bold", 7.2)
    c.drawCentredString(PAGE_WIDTH - MARGIN - 23.5 * mm, PAGE_HEIGHT - 23.4 * mm, "EXECUTIVE BRIEF")

    y = PAGE_HEIGHT - 62 * mm
    c.setFillColor(GREEN)
    c.setFont("Helvetica-Bold", 8)
    c.drawString(MARGIN, y, "SCENARIO IMPACT BRIEF")
    y -= 10 * mm
    c.setFillColor(INK)
    c.setFont("Helvetica-Bold", 24)
    c.drawString(MARGIN, y, "Pelaporan Insiden Layanan Digital")
    y -= 7 * mm
    paragraph(c, "Bagaimana pelaporan awal dalam 24 jam memengaruhi kesiapan bank digital, otoritas, dan penyedia infrastruktur pada satu snapshot skenario?", MARGIN, y, PAGE_WIDTH - 2 * MARGIN, styles["Lead"])

    y = PAGE_HEIGHT - 132 * mm
    card_width = (PAGE_WIDTH - 2 * MARGIN - 3 * mm * 3) / 4
    metric_card(c, MARGIN, y, card_width, "Entitas terpetakan", "8", "Otoritas, pelaku, mitra infrastruktur, dan nasabah", GREEN)
    metric_card(c, MARGIN + (card_width + 3 * mm), y, card_width, "Kesiapan tertinggi", "90%", "Nasabah digital pada jalur komunikasi terkoordinasi", BLUE)
    metric_card(c, MARGIN + 2 * (card_width + 3 * mm), y, card_width, "Titik review", "42%", "Kesiapan akses log penyedia infrastruktur", GOLD)
    metric_card(c, MARGIN + 3 * (card_width + 3 * mm), y, card_width, "Eksplorasi", "200", "Run inti yang direkam pada snapshot skenario", GREEN)

    y = PAGE_HEIGHT - 158 * mm
    round_rect(c, MARGIN, y - 35 * mm, PAGE_WIDTH - 2 * MARGIN, 35 * mm, MINT)
    c.setFillColor(GREEN)
    c.setFont("Helvetica-Bold", 8)
    c.drawString(MARGIN + 5 * mm, y - 8 * mm, "PRIORITAS REVIEW PERTAMA")
    c.setFillColor(INK)
    c.setFont("Helvetica-Bold", 14)
    c.drawString(MARGIN + 5 * mm, y - 16 * mm, "Bank Digital Nusantara - kesiapan laporan 24 jam")
    paragraph(c, "Model menempatkan akses log pihak ketiga, jalur eskalasi, dan kesiapan petugas sebagai tiga pengungkit yang paling menentukan. Fokus review adalah menyatukan SLA, pemilik keputusan, dan format informasi awal.", MARGIN + 5 * mm, y - 20 * mm, PAGE_WIDTH - 2 * MARGIN - 10 * mm, styles["BodySmall"])

    y = PAGE_HEIGHT - 208 * mm
    c.setFillColor(INK)
    c.setFont("Helvetica-Bold", 11)
    c.drawString(MARGIN, y, "Peta kondisi per entitas")
    entities = [
        ("OJK", "Siap memantau", "Pedoman klasifikasi dan ritme pemantauan"),
        ("Bank Indonesia", "Terkelola", "Keselarasan notifikasi sistem pembayaran"),
        ("PPATK", "Perlu sinkronisasi", "Parameter pertukaran informasi awal"),
        ("LPS", "Siap mendukung", "Sinyal eskalasi untuk kontinjensi"),
        ("Komdigi", "Terkelola", "Konsistensi taksonomi insiden teknis"),
        ("Penyedia Infrastruktur Kritis", "Perlu perhatian", "SLA akses log di luar jam kerja"),
    ]
    row_y = y - 8 * mm
    for index, (name, state, note) in enumerate(entities):
        col = index % 2
        row = index // 2
        x = MARGIN + col * (PAGE_WIDTH - 2 * MARGIN) / 2
        yy = row_y - row * 13 * mm
        c.setFillColor(GREEN if state in ("Siap memantau", "Siap mendukung") else GOLD if state == "Perlu perhatian" else BLUE)
        c.circle(x + 2 * mm, yy, 2 * mm, fill=1, stroke=0)
        c.setFillColor(INK)
        c.setFont("Helvetica-Bold", 8.5)
        c.drawString(x + 6 * mm, yy + 1.2 * mm, name)
        c.setFillColor(MUTED)
        c.setFont("Helvetica", 7.2)
        c.drawString(x + 6 * mm, yy - 2.5 * mm, f"{state} - {note}")
    footer(c, 1)


def page_two(c: canvas.Canvas) -> None:
    styles = getSampleStyleSheet()
    styles.add(ParagraphStyle(name="Body", parent=styles["BodyText"], fontName="Helvetica", fontSize=8.5, leading=12, textColor=INK))

    c.setFillColor(FOREST)
    c.rect(0, PAGE_HEIGHT - 24 * mm, PAGE_WIDTH, 24 * mm, fill=1, stroke=0)
    c.setFillColor(colors.white)
    c.setFont("Helvetica-Bold", 11)
    c.drawString(MARGIN, PAGE_HEIGHT - 14 * mm, "Koordinasi, pengungkit, dan alur presentasi")

    top = PAGE_HEIGHT - 38 * mm
    c.setFillColor(INK)
    c.setFont("Helvetica-Bold", 12)
    c.drawString(MARGIN, top, "Hubungan yang perlu diperlihatkan")
    flow = [
        ("OJK", "Bank Digital Nusantara", "supervisi dan pedoman", GREEN),
        ("Bank Indonesia", "Bank Digital Nusantara", "notifikasi sistem pembayaran", BLUE),
        ("Bank Digital Nusantara", "PPATK / LPS", "koordinasi informasi dan kontinjensi", GOLD),
        ("Komdigi", "Penyedia Infrastruktur Kritis", "kesiapan teknis dan akses log", colors.HexColor("#76518F")),
    ]
    y = top - 9 * mm
    for source, target, label, accent in flow:
        round_rect(c, MARGIN, y - 9 * mm, 43 * mm, 9 * mm, colors.white, LINE, 2.5 * mm)
        c.setFillColor(INK); c.setFont("Helvetica-Bold", 8); c.drawCentredString(MARGIN + 21.5 * mm, y - 5.8 * mm, source)
        c.setStrokeColor(accent); c.setLineWidth(1.8); c.line(MARGIN + 46 * mm, y - 4.5 * mm, MARGIN + 75 * mm, y - 4.5 * mm)
        c.setFillColor(accent); c.circle(MARGIN + 75 * mm, y - 4.5 * mm, 1.7 * mm, fill=1, stroke=0)
        round_rect(c, MARGIN + 79 * mm, y - 9 * mm, 45 * mm, 9 * mm, colors.white, LINE, 2.5 * mm)
        c.setFillColor(INK); c.setFont("Helvetica-Bold", 8); c.drawCentredString(MARGIN + 101.5 * mm, y - 5.8 * mm, target)
        c.setFillColor(MUTED); c.setFont("Helvetica", 7.2); c.drawString(MARGIN + 128 * mm, y - 5.8 * mm, label)
        y -= 14 * mm

    top = PAGE_HEIGHT - 116 * mm
    c.setFillColor(INK)
    c.setFont("Helvetica-Bold", 12)
    c.drawString(MARGIN, top, "Run of show - 45 detik")
    steps = [
        ("00-08", "Masuk ke Quick Simulation", "Tekankan satu input regulasi, scope otomatis, dan evidence coverage."),
        ("08-20", "Buka Ringkasan Dampak", "Sorot Bank Digital Nusantara sebagai prioritas review dan peta kondisi 8 entitas."),
        ("20-34", "Buka Entity Relationship Map", "Tunjukkan relasi OJK, BI, PPATK, LPS, Komdigi, bank, dan infrastruktur."),
        ("34-42", "Buka Entity Chat", "Pilih satu entitas dan tunjukkan pertanyaan serta jawaban berbasis snapshot."),
        ("42-45", "Tutup dengan Impact Brief", "Unduh PDF dan ulangi batas: keluaran model untuk review, bukan respons resmi."),
    ]
    y = top - 8 * mm
    for time, title, detail in steps:
        round_rect(c, MARGIN, y - 10 * mm, 18 * mm, 10 * mm, GOLD_LIGHT)
        c.setFillColor(GOLD); c.setFont("Helvetica-Bold", 8); c.drawCentredString(MARGIN + 9 * mm, y - 6.2 * mm, time)
        c.setFillColor(INK); c.setFont("Helvetica-Bold", 8.5); c.drawString(MARGIN + 23 * mm, y - 3.4 * mm, title)
        c.setFillColor(MUTED); c.setFont("Helvetica", 7.4); c.drawString(MARGIN + 23 * mm, y - 7.2 * mm, detail)
        y -= 13 * mm

    footer(c, 2)


def create_pdf(path: Path) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    c = canvas.Canvas(str(path), pagesize=A4, pageCompression=1)
    c.setTitle("ReguSim Impact Brief 2026")
    c.setAuthor("ReguSim")
    c.setSubject("Scenario impact briefing")
    page_one(c)
    c.showPage()
    page_two(c)
    c.save()


if __name__ == "__main__":
    for output in OUTPUTS:
        create_pdf(output)
        print(output)

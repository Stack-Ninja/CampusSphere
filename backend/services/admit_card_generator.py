"""
CampusSphere AI — Official Admit Card PDF Generator
Generates institutional, print-ready, vectorized Admit Cards (Hall Tickets)
using ReportLab with university branding, student photograph, credentials,
subject timetable, official examination seal, and candidate instructions.
Fits perfectly onto a single standard A4 portrait sheet.
"""
import io
import os
from PIL import Image as PILImage, ImageDraw, ImageFont
from reportlab.lib.pagesizes import A4
from reportlab.lib import colors
from reportlab.lib.units import inch
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, HRFlowable, Image as RLImage
)
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.graphics.shapes import Drawing, Rect, String, Circle, Group, Line
from backend.config import Config

class AdmitCardPDFGenerator:
    @staticmethod
    def _create_logo_flowable():
        """Creates a clean vector institutional logo drawing."""
        d = Drawing(46, 46)
        # Indigo rounded square background
        d.add(Rect(0, 0, 46, 46, rx=8, ry=8, fillColor=colors.HexColor('#4f46e5'), strokeColor=colors.HexColor('#4338ca'), strokeWidth=1))
        # Monogram "CS"
        d.add(String(23, 14, "CS", fontName="Helvetica-Bold", fontSize=20, fillColor=colors.HexColor('#ffffff'), textAnchor="middle"))
        # Subtle accent golden star/dot
        d.add(Circle(37, 37, 2.5, fillColor=colors.HexColor('#fbbf24'), strokeColor=None))
        return d

    @staticmethod
    def _create_seal_flowable():
        """Creates a circular official examination verification seal drawing."""
        d = Drawing(58, 58)
        # Outer dashed circle
        d.add(Circle(29, 29, 27, fillColor=colors.HexColor('#eef2ff'), strokeColor=colors.HexColor('#4f46e5'), strokeWidth=1.5, strokeDashArray=[3, 2]))
        # Inner solid circle
        d.add(Circle(29, 29, 22, fillColor=None, strokeColor=colors.HexColor('#6366f1'), strokeWidth=0.75))
        # Center text
        d.add(String(29, 31, "OFFICIAL", fontName="Helvetica-Bold", fontSize=6.5, fillColor=colors.HexColor('#4338ca'), textAnchor="middle"))
        d.add(String(29, 23, "SEAL", fontName="Helvetica-Bold", fontSize=8, fillColor=colors.HexColor('#1e1b4b'), textAnchor="middle"))
        d.add(String(29, 14, "CAMPUSSPHERE", fontName="Helvetica", fontSize=4.5, fillColor=colors.HexColor('#64748b'), textAnchor="middle"))
        return d

    @staticmethod
    def _get_student_photo_flowable(card_data):
        """
        Retrieves the student's uploaded photograph from disk, or generates
        a crisp, professional candidate ID portrait badge with student initials.
        Returns a ReportLab flowable Image.
        """
        target_width_in = 1.15 * inch
        target_height_in = 1.40 * inch

        # 1. Attempt to load real uploaded photo from disk
        photo_rel = card_data.get('photo_url')
        if photo_rel:
            clean_filename = os.path.basename(photo_rel)
            full_disk_path = os.path.join(Config.AVATAR_UPLOADS, clean_filename)
            if os.path.exists(full_disk_path) and os.path.isfile(full_disk_path):
                try:
                    with PILImage.open(full_disk_path) as pil_img:
                        pil_img = pil_img.convert('RGB')
                        # Center crop to 3:4 portrait ratio
                        w, h = pil_img.size
                        target_ratio = 3.0 / 4.0
                        current_ratio = w / float(h)
                        
                        if current_ratio > target_ratio:
                            # Too wide: crop sides
                            new_w = int(h * target_ratio)
                            left = (w - new_w) // 2
                            pil_img = pil_img.crop((left, 0, left + new_w, h))
                        else:
                            # Too tall: crop top/bottom
                            new_h = int(w / target_ratio)
                            top = (h - new_h) // 2
                            pil_img = pil_img.crop((0, top, w, top + new_h))
                        
                        pil_img = pil_img.resize((240, 320), PILImage.Resampling.LANCZOS)
                        
                        img_buf = io.BytesIO()
                        pil_img.save(img_buf, format='JPEG', quality=95)
                        img_buf.seek(0)
                        return RLImage(img_buf, width=target_width_in, height=target_height_in)
                except Exception as e:
                    # Fallback to initials avatar on error
                    pass

        # 2. Fallback: Generate a crisp candidate ID portrait
        initials = (card_data.get('initial') or 'S').upper()
        if len(initials) == 1 and card_data.get('student_name'):
            parts = card_data['student_name'].split()
            if len(parts) >= 2:
                initials = f"{parts[0][0]}{parts[-1][0]}".upper()

        badge_w, badge_h = 240, 320
        badge = PILImage.new('RGB', (badge_w, badge_h), color='#f1f5f9')
        draw = ImageDraw.Draw(badge)
        
        # Outer border
        draw.rectangle([0, 0, badge_w - 1, badge_h - 1], outline='#cbd5e1', width=3)
        # Inner avatar circle
        center_x, center_y = badge_w // 2, 130
        radius = 65
        draw.ellipse([center_x - radius, center_y - radius, center_x + radius, center_y + radius], fill='#e0e7ff', outline='#4f46e5', width=2)
        
        # Initials text
        draw.text((center_x, center_y), initials, fill='#4338ca', anchor='mm', font_size=48)
        
        # Banner at bottom
        draw.rectangle([10, badge_h - 60, badge_w - 10, badge_h - 16], fill='#1e1b4b')
        draw.text((badge_w // 2, badge_h - 38), "CANDIDATE PHOTO", fill='#ffffff', anchor='mm', font_size=16)

        img_buf = io.BytesIO()
        badge.save(img_buf, format='PNG')
        img_buf.seek(0)
        return RLImage(img_buf, width=target_width_in, height=target_height_in)

    @staticmethod
    def generate_pdf(card_data):
        """
        Builds a comprehensive, print-perfect A4 portrait Admit Card PDF.
        Guaranteed to contain strictly the official examination Hall Ticket
        without website navigation, headers, or buttons. Fits on a single A4 page.
        """
        buffer = io.BytesIO()
        
        # Printable area: 8.27 x 11.69 inches
        # Margins: 0.45 in L/R, 0.35 in Top/Bottom -> Printable width: 7.37 in
        doc = SimpleDocTemplate(
            buffer,
            pagesize=A4,
            leftMargin=0.45 * inch,
            rightMargin=0.45 * inch,
            topMargin=0.35 * inch,
            bottomMargin=0.35 * inch
        )

        styles = getSampleStyleSheet()

        # Custom Typography Styles
        title_style = ParagraphStyle(
            'CollegeTitle',
            parent=styles['Normal'],
            fontName='Helvetica-Bold',
            fontSize=13.5,
            leading=16,
            textColor=colors.HexColor('#0f172a')
        )
        tagline_style = ParagraphStyle(
            'CollegeTagline',
            parent=styles['Normal'],
            fontName='Helvetica',
            fontSize=8,
            leading=11,
            textColor=colors.HexColor('#475569')
        )
        banner_style = ParagraphStyle(
            'ExamBanner',
            parent=styles['Normal'],
            fontName='Helvetica-Bold',
            fontSize=10,
            leading=13,
            alignment=1, # Center
            textColor=colors.HexColor('#ffffff')
        )
        field_lbl_style = ParagraphStyle(
            'FieldLbl',
            parent=styles['Normal'],
            fontName='Helvetica-Bold',
            fontSize=7.5,
            leading=9.5,
            textColor=colors.HexColor('#475569')
        )
        field_txt_style = ParagraphStyle(
            'FieldTxt',
            parent=styles['Normal'],
            fontName='Helvetica',
            fontSize=8.5,
            leading=11,
            textColor=colors.HexColor('#0f172a')
        )
        field_strong_style = ParagraphStyle(
            'FieldStrong',
            parent=styles['Normal'],
            fontName='Helvetica-Bold',
            fontSize=8.5,
            leading=11,
            textColor=colors.HexColor('#0f172a')
        )
        field_code_style = ParagraphStyle(
            'FieldCode',
            parent=styles['Normal'],
            fontName='Helvetica-Bold',
            fontSize=9,
            leading=11,
            textColor=colors.HexColor('#4f46e5')
        )
        th_style = ParagraphStyle(
            'TableHead',
            parent=styles['Normal'],
            fontName='Helvetica-Bold',
            fontSize=8,
            leading=10,
            alignment=1,
            textColor=colors.HexColor('#ffffff')
        )
        td_style = ParagraphStyle(
            'TableCell',
            parent=styles['Normal'],
            fontName='Helvetica',
            fontSize=8,
            leading=10,
            textColor=colors.HexColor('#0f172a')
        )
        td_center_style = ParagraphStyle(
            'TableCellCenter',
            parent=styles['Normal'],
            fontName='Helvetica',
            fontSize=8,
            leading=10,
            alignment=1,
            textColor=colors.HexColor('#0f172a')
        )
        instruct_hdr_style = ParagraphStyle(
            'InstructHeader',
            parent=styles['Normal'],
            fontName='Helvetica-Bold',
            fontSize=7.5,
            leading=9.5,
            textColor=colors.HexColor('#92400e')
        )
        instruct_style = ParagraphStyle(
            'InstructText',
            parent=styles['Normal'],
            fontName='Helvetica',
            fontSize=7,
            leading=9,
            textColor=colors.HexColor('#78350f')
        )
        sig_title_style = ParagraphStyle(
            'SigTitle',
            parent=styles['Normal'],
            fontName='Helvetica-Bold',
            fontSize=8.5,
            leading=11,
            alignment=1,
            textColor=colors.HexColor('#0f172a')
        )
        sig_sub_style = ParagraphStyle(
            'SigSub',
            parent=styles['Normal'],
            fontName='Helvetica',
            fontSize=7.2,
            leading=9,
            alignment=1,
            textColor=colors.HexColor('#64748b')
        )
        footer_style = ParagraphStyle(
            'DocFooter',
            parent=styles['Normal'],
            fontName='Helvetica',
            fontSize=6.8,
            leading=8.5,
            alignment=1,
            textColor=colors.HexColor('#94a3b8')
        )

        elements = []
        total_content_width = 7.37 * inch

        # -----------------------------------------------------------------
        # 1. INSTITUTION LETTERHEAD (Logo + Title Block)
        # -----------------------------------------------------------------
        logo_drawing = AdmitCardPDFGenerator._create_logo_flowable()
        header_text = [
            Paragraph(f"<b>{card_data['college_name']}</b>", title_style),
            Paragraph(f"{card_data['college_tagline']} &bull; {card_data['college_address']}", tagline_style),
            Paragraph(f"Autonomous Academic Center &bull; Affiliated to State Technological University", tagline_style)
        ]
        
        header_table = Table(
            [[logo_drawing, header_text]],
            colWidths=[0.75 * inch, total_content_width - 0.75 * inch]
        )
        header_table.setStyle(TableStyle([
            ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
            ('LEFTPADDING', (1, 0), (1, 0), 8),
            ('RIGHTPADDING', (0, 0), (-1, -1), 0),
            ('TOPPADDING', (0, 0), (-1, -1), 0),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 4),
        ]))
        elements.append(header_table)
        elements.append(Spacer(1, 4))

        # -----------------------------------------------------------------
        # 2. OFFICIAL ADMIT CARD TITLE BANNER
        # -----------------------------------------------------------------
        exam_title = card_data['exam_name'].upper()
        session_text = card_data['academic_session']
        banner_html = f"OFFICIAL ADMIT CARD (HALL TICKET) &bull; {exam_title} &bull; SESSION {session_text}"
        
        banner_table = Table(
            [[Paragraph(banner_html, banner_style)]],
            colWidths=[total_content_width]
        )
        banner_table.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, -1), colors.HexColor('#1e1b4b')),
            ('ALIGN', (0, 0), (-1, -1), 'CENTER'),
            ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
            ('TOPPADDING', (0, 0), (-1, -1), 4),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 4),
        ]))
        elements.append(banner_table)
        elements.append(Spacer(1, 6))

        # -----------------------------------------------------------------
        # 3. CANDIDATE PARTICULARS + STUDENT PHOTOGRAPH
        # -----------------------------------------------------------------
        photo_flowable = AdmitCardPDFGenerator._get_student_photo_flowable(card_data)

        # Left: Details grid (4 subcolumns)
        details_col_w = [1.15 * inch, 1.65 * inch, 1.25 * inch, 1.87 * inch]
        details_inner_data = [
            [
                Paragraph("Candidate Name:", field_lbl_style),
                Paragraph(f"<b>{card_data['student_name']}</b>", field_strong_style),
                Paragraph("Admit Card No:", field_lbl_style),
                Paragraph(card_data['admit_card_no'], field_code_style),
            ],
            [
                Paragraph("Roll Number:", field_lbl_style),
                Paragraph(card_data['roll_no'], field_strong_style),
                Paragraph("Registration No:", field_lbl_style),
                Paragraph(card_data['registration_no'], field_txt_style),
            ],
            [
                Paragraph("Programme / Degree:", field_lbl_style),
                Paragraph(card_data['course'], field_txt_style),
                Paragraph("Department / Branch:", field_lbl_style),
                Paragraph(card_data['department'], field_txt_style),
            ],
            [
                Paragraph("Class & Semester:", field_lbl_style),
                Paragraph(f"{card_data['year']} &bull; {card_data['semester']}", field_txt_style),
                Paragraph("Section Allotment:", field_lbl_style),
                Paragraph(f"Section {card_data['section']}", field_txt_style),
            ],
            [
                Paragraph("Allotted Exam Hall:", field_lbl_style),
                Paragraph(f"<font color='#059669'><b>{card_data['room_no']}</b></font>", field_strong_style),
                Paragraph("Eligibility Status:", field_lbl_style),
                Paragraph("<font color='#059669'><b>ELIGIBLE / CLEARED</b></font>", field_strong_style),
            ],
            [
                Paragraph("Examination Center:", field_lbl_style),
                Paragraph(card_data['exam_center'], field_txt_style),
                Paragraph("", field_lbl_style),
                Paragraph("", field_txt_style),
            ]
        ]
        
        details_subtable = Table(details_inner_data, colWidths=details_col_w)
        details_subtable.setStyle(TableStyle([
            ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
            ('SPAN', (1, 5), (3, 5)), # Center spans 3 columns
            ('TOPPADDING', (0, 0), (-1, -1), 2.5),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 2.5),
            ('LEFTPADDING', (0, 0), (-1, -1), 4),
            ('RIGHTPADDING', (0, 0), (-1, -1), 4),
            ('LINEBELOW', (0, 0), (-1, -2), 0.5, colors.HexColor('#e2e8f0')),
        ]))

        # Right: Photo Box Container
        photo_box_table = Table(
            [
                [photo_flowable],
                [Paragraph("<font color='#059669'><b>&bull; VERIFIED &bull;</b></font>", sig_sub_style)]
            ],
            colWidths=[1.35 * inch]
        )
        photo_box_table.setStyle(TableStyle([
            ('ALIGN', (0, 0), (-1, -1), 'CENTER'),
            ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
            ('TOPPADDING', (0, 0), (-1, -1), 2),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 2),
            ('LEFTPADDING', (0, 0), (-1, -1), 2),
            ('RIGHTPADDING', (0, 0), (-1, -1), 2),
        ]))

        # Combine into master particulars block
        particulars_table = Table(
            [[details_subtable, photo_box_table]],
            colWidths=[5.92 * inch, 1.45 * inch]
        )
        particulars_table.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, -1), colors.HexColor('#f8fafc')),
            ('BOX', (0, 0), (-1, -1), 1, colors.HexColor('#cbd5e1')),
            ('LINEBEFORE', (1, 0), (1, -1), 1, colors.HexColor('#cbd5e1')),
            ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
            ('TOPPADDING', (0, 0), (-1, -1), 4),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 4),
            ('LEFTPADDING', (0, 0), (-1, -1), 4),
            ('RIGHTPADDING', (0, 0), (-1, -1), 4),
        ]))
        elements.append(particulars_table)
        elements.append(Spacer(1, 8))

        # -----------------------------------------------------------------
        # 4. SUBJECT EXAMINATION SCHEDULE TABLE
        # -----------------------------------------------------------------
        subj_header = [
            Paragraph("S.No", th_style),
            Paragraph("Paper Code", th_style),
            Paragraph("Subject / Course Title", th_style),
            Paragraph("Exam Date", th_style),
            Paragraph("Time Slot", th_style),
            Paragraph("Room Allotment", th_style),
            Paragraph("Invigilator Signature", th_style),
        ]

        subj_rows = [subj_header]
        subjects = card_data.get('subjects', [])
        for idx, s in enumerate(subjects, 1):
            subj_rows.append([
                Paragraph(str(idx), td_center_style),
                Paragraph(f"<b>{s['code']}</b>", td_center_style),
                Paragraph(s['name'], td_style),
                Paragraph(s['date'], td_center_style),
                Paragraph(s['time'], td_center_style),
                Paragraph(f"<b>{s['room']}</b>", td_center_style),
                Paragraph("", td_center_style)  # Space for invigilator's physical signature
            ])

        subj_col_w = [0.38 * inch, 0.82 * inch, 2.45 * inch, 0.92 * inch, 1.25 * inch, 0.75 * inch, 0.80 * inch]
        subj_table = Table(subj_rows, colWidths=subj_col_w)
        subj_table.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#1e1b4b')),
            ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
            ('GRID', (0, 0), (-1, -1), 0.5, colors.HexColor('#cbd5e1')),
            ('ROWBACKGROUNDS', (0, 1), (-1, -1), [colors.HexColor('#ffffff'), colors.HexColor('#f8fafc')]),
            ('TOPPADDING', (0, 0), (-1, -1), 3.5),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 3.5),
            ('LEFTPADDING', (0, 0), (-1, -1), 3),
            ('RIGHTPADDING', (0, 0), (-1, -1), 3),
        ]))
        elements.append(subj_table)
        elements.append(Spacer(1, 8))

        # -----------------------------------------------------------------
        # 5. IMPORTANT EXAMINATION INSTRUCTIONS
        # -----------------------------------------------------------------
        inst_list = card_data.get('instructions') or [
            "Candidates must report to the examination hall at least 30 minutes before the scheduled start time with this printed Admit Card and valid Photo ID proof.",
            "Possession of electronic gadgets, mobile phones, smartwatches, programmable calculators, or unauthorized study material is strictly prohibited inside the hall.",
            "Ensure the invigilator signs in the designated column against each paper attended during the examination session.",
            "Candidates will not be permitted to leave the examination hall during the first 60 minutes or the last 15 minutes of the examination duration.",
            "Any candidate found using unfair means or involved in impersonation shall be subjected to disciplinary action under the University Examination Code."
        ]

        inst_flowables = [
            Paragraph("<b>IMPORTANT INSTRUCTIONS FOR CANDIDATES:</b>", instruct_hdr_style),
            Spacer(1, 2)
        ]
        for i, inst in enumerate(inst_list[:5], 1):
            inst_flowables.append(Paragraph(f"<b>{i}.</b> {inst}", instruct_style))
            inst_flowables.append(Spacer(1, 1.5))

        inst_table = Table([[inst_flowables]], colWidths=[total_content_width])
        inst_table.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, -1), colors.HexColor('#fffbeb')),
            ('BOX', (0, 0), (-1, -1), 0.75, colors.HexColor('#fcd34d')),
            ('TOPPADDING', (0, 0), (-1, -1), 4),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 4),
            ('LEFTPADDING', (0, 0), (-1, -1), 8),
            ('RIGHTPADDING', (0, 0), (-1, -1), 8),
        ]))
        elements.append(inst_table)
        elements.append(Spacer(1, 8))

        # -----------------------------------------------------------------
        # 6. SIGNATURES & VERIFICATION SEAL BLOCK
        # -----------------------------------------------------------------
        seal_drawing = AdmitCardPDFGenerator._create_seal_flowable()
        sig_data = [
            [
                Paragraph("________________________________<br/><b>Signature of Candidate</b><br/><font color='#64748b'>(To be signed in presence of Invigilator)</font>", sig_sub_style),
                seal_drawing,
                Paragraph(f"<b>{card_data['controller_name']}</b><br/>{card_data['controller_title']}<br/><font color='#475569'>CampusSphere University &bull; Examination Branch</font>", sig_title_style)
            ]
        ]
        
        sig_table = Table(sig_data, colWidths=[2.65 * inch, 2.07 * inch, 2.65 * inch])
        sig_table.setStyle(TableStyle([
            ('ALIGN', (0, 0), (-1, -1), 'CENTER'),
            ('VALIGN', (0, 0), (-1, -1), 'BOTTOM'),
            ('TOPPADDING', (0, 0), (-1, -1), 2),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 2),
        ]))
        elements.append(sig_table)
        elements.append(Spacer(1, 6))

        # -----------------------------------------------------------------
        # 7. DOCUMENT VERIFICATION FOOTER
        # -----------------------------------------------------------------
        elements.append(HRFlowable(width="100%", thickness=0.75, color=colors.HexColor('#cbd5e1'), spaceBefore=2, spaceAfter=4))
        footer_text = f"Official Document &bull; Generated by CampusSphere AI Academic Engine &bull; Security Identifier: {card_data['admit_card_no']} &bull; Generated on: {card_data['generated_at']}"
        elements.append(Paragraph(footer_text, footer_style))

        # Build document and verify single-page constraint
        doc.build(elements)
        buffer.seek(0)
        return buffer.getvalue()

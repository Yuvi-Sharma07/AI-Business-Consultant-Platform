import os
from datetime import datetime
from pptx import Presentation
from pptx.util import Inches, Pt
from pptx.dml.color import RGBColor
from reportlab.lib.pagesizes import letter
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib import colors
from typing import Dict, Any, List

class ReportGenerator:
    @staticmethod
    def ensure_export_dir() -> str:
        """Creates the exports directory if it does not exist."""
        export_dir = os.path.join(os.getcwd(), "exports", "reports")
        os.makedirs(export_dir, exist_ok=True)
        return export_dir

    @classmethod
    def generate_pdf(cls, dataset_name: str, kpis: Dict[str, Any], top_products: List[Dict[str, Any]], 
                     recommendations: List[str], insights: List[str]) -> str:
        """
        Generates a professional executive PDF report containing KPIs, charts data,
        insights, and recommendations.
        """
        export_dir = cls.ensure_export_dir()
        filename = f"executive_report_{int(datetime.utcnow().timestamp())}.pdf"
        file_path = os.path.join(export_dir, filename)
        
        doc = SimpleDocTemplate(file_path, pagesize=letter, rightMargin=40, leftMargin=40, topMargin=40, bottomMargin=40)
        story = []
        
        styles = getSampleStyleSheet()
        
        # Define Custom Styles
        title_style = ParagraphStyle(
            name='DocTitle',
            parent=styles['Title'],
            fontName='Helvetica-Bold',
            fontSize=24,
            leading=28,
            textColor=colors.HexColor('#1E1B4B'), # Dark Indigo
            alignment=0,
            spaceAfter=20
        )
        
        h1_style = ParagraphStyle(
            name='Heading1_Custom',
            parent=styles['Heading1'],
            fontName='Helvetica-Bold',
            fontSize=16,
            leading=20,
            textColor=colors.HexColor('#312E81'), # Indigo
            spaceBefore=15,
            spaceAfter=8,
            keepWithNext=True
        )

        body_style = ParagraphStyle(
            name='Body_Custom',
            parent=styles['BodyText'],
            fontName='Helvetica',
            fontSize=10,
            leading=14,
            textColor=colors.HexColor('#374151'), # Cool Grey
            spaceAfter=6
        )

        bullet_style = ParagraphStyle(
            name='Bullet_Custom',
            parent=body_style,
            leftIndent=15,
            firstLineIndent=-10,
            spaceAfter=4
        )

        # Header Block
        story.append(Paragraph("AI Business Consultant Platform", ParagraphStyle('SubText', parent=body_style, fontSize=8, textColor=colors.HexColor('#6B7280'), spaceAfter=5)))
        story.append(Paragraph(f"Executive Briefing: {dataset_name}", title_style))
        story.append(Paragraph(f"Generated on {datetime.now().strftime('%Y-%m-%d %H:%M:%S')} | Confidential - Enterprise View", ParagraphStyle('Meta', parent=body_style, fontName='Helvetica-Oblique', fontSize=9, spaceAfter=20)))
        
        story.append(Spacer(1, 10))
        
        # Financial KPI Section
        story.append(Paragraph("Key Performance Metrics Summary", h1_style))
        kpi_data = [
            ["Metric KPI", "Reported Value", "Target Status"],
            ["Total Revenue", f"${kpis.get('total_revenue', 0.0):,.2f}", "On Track"],
            ["Total Net Profit", f"${kpis.get('total_profit', 0.0):,.2f}", "Stable"],
            ["Operating Profit Margin", f"{kpis.get('profit_margin', 0.0):.2f}%", "Healthy"],
            ["Recent MoM Growth Rate", f"{kpis.get('growth_rate', 0.0):+.2f}%", "Monitored"]
        ]
        kpi_table = Table(kpi_data, colWidths=[200, 180, 150])
        kpi_table.setStyle(TableStyle([
            ('BACKGROUND', (0,0), (-1,0), colors.HexColor('#312E81')),
            ('TEXTCOLOR', (0,0), (-1,0), colors.whitesmoke),
            ('ALIGN', (0,0), (-1,-1), 'LEFT'),
            ('FONTNAME', (0,0), (-1,0), 'Helvetica-Bold'),
            ('FONTSIZE', (0,0), (-1,0), 10),
            ('BOTTOMPADDING', (0,0), (-1,0), 8),
            ('BACKGROUND', (0,1), (-1,-1), colors.HexColor('#F9FAFB')),
            ('GRID', (0,0), (-1,-1), 0.5, colors.HexColor('#E5E7EB')),
            ('ROWBACKGROUNDS', (0,1), (-1,-1), [colors.white, colors.HexColor('#F3F4F6')]),
            ('FONTNAME', (0,1), (-1,-1), 'Helvetica'),
            ('FONTSIZE', (0,1), (-1,-1), 9),
            ('PADDING', (0,1), (-1,-1), 6),
        ]))
        story.append(kpi_table)
        story.append(Spacer(1, 15))

        # Top Performing Products
        story.append(Paragraph("Top Performing Products / Segments", h1_style))
        prod_data = [["Product Identifier / Category Name", "Aggregated Revenue Contribution"]]
        for p in top_products[:5]:
            prod_data.append([p.get("name", "Unknown"), f"${p.get("revenue", 0.0):,.2f}"])
        
        prod_table = Table(prod_data, colWidths=[300, 230])
        prod_table.setStyle(TableStyle([
            ('BACKGROUND', (0,0), (-1,0), colors.HexColor('#4F46E5')),
            ('TEXTCOLOR', (0,0), (-1,0), colors.whitesmoke),
            ('ALIGN', (0,0), (-1,-1), 'LEFT'),
            ('FONTNAME', (0,0), (-1,0), 'Helvetica-Bold'),
            ('BOTTOMPADDING', (0,0), (-1,0), 6),
            ('GRID', (0,0), (-1,-1), 0.5, colors.HexColor('#E5E7EB')),
            ('ROWBACKGROUNDS', (0,1), (-1,-1), [colors.white, colors.HexColor('#F9FAFB')]),
            ('PADDING', (0,1), (-1,-1), 5),
            ('FONTSIZE', (0,1), (-1,-1), 9),
        ]))
        story.append(prod_table)
        story.append(Spacer(1, 15))

        # Executive Insights
        story.append(Paragraph("AI-Generated Diagnostic Insights", h1_style))
        for ins in insights:
            story.append(Paragraph(f"• {ins}", bullet_style))
        story.append(Spacer(1, 10))

        # Recommendations
        story.append(Paragraph("Strategic Actions & Recommendations", h1_style))
        for idx, rec in enumerate(recommendations, 1):
            story.append(Paragraph(f"<b>{idx}.</b> {rec}", bullet_style))

        # Build PDF
        doc.build(story)
        return file_path

    @classmethod
    def generate_pptx(cls, dataset_name: str, kpis: Dict[str, Any], top_products: List[Dict[str, Any]], 
                      recommendations: List[str]) -> str:
        """
        Generates a professional, branded PowerPoint presentation containing
        KPI tables, Top Products charts data, and business recommendations.
        """
        export_dir = cls.ensure_export_dir()
        filename = f"executive_brief_{int(datetime.utcnow().timestamp())}.pptx"
        file_path = os.path.join(export_dir, filename)

        prs = Presentation()
        
        # 1. Slide 1: Title Slide (Dark Indigo Theme)
        slide_layout = prs.slide_layouts[5] # Blank layout with title container
        slide = prs.slides.add_slide(slide_layout)
        
        # Set Dark Background for Title
        background = slide.background
        fill = background.fill
        fill.solid()
        fill.fore_color.rgb = RGBColor(30, 27, 75) # Hex #1E1B4B
        
        # Add Title TextBox
        txBox = slide.shapes.add_textbox(Inches(1), Inches(2), Inches(8), Inches(2))
        tf = txBox.text_frame
        p = tf.add_paragraph()
        p.text = "EXECUTIVE CONSULTING BRIEF"
        p.font.bold = True
        p.font.size = Pt(36)
        p.font.color.rgb = RGBColor(249, 250, 251) # Off white
        p.font.name = "Arial"
        
        p2 = tf.add_paragraph()
        p2.text = f"Dataset Analysis: {dataset_name}\nPowered by AI Business Consultant Platform"
        p2.font.size = Pt(18)
        p2.font.color.rgb = RGBColor(156, 163, 175) # Light grey
        p2.font.name = "Arial"
        
        # 2. Slide 2: Financial KPIs (Light Background with Navy accents)
        slide = prs.slides.add_slide(prs.slide_layouts[5])
        title = slide.shapes.title
        title.text = "Financial Performance Dashboard"
        title.text_frame.paragraphs[0].font.color.rgb = RGBColor(30, 27, 75)
        title.text_frame.paragraphs[0].font.bold = True
        
        # Add a table for metrics
        rows = 5
        cols = 2
        left = Inches(1)
        top = Inches(2)
        width = Inches(8)
        height = Inches(4)
        
        table_shape = slide.shapes.add_table(rows, cols, left, top, width, height)
        table = table_shape.table
        
        # Set table column widths
        table.columns[0].width = Inches(4.5)
        table.columns[1].width = Inches(3.5)
        
        # Fill Table
        headers = ["Operational Indicator", "Computed Value"]
        for col_idx, header in enumerate(headers):
            cell = table.cell(0, col_idx)
            cell.text = header
            cell.fill.solid()
            cell.fill.fore_color.rgb = RGBColor(79, 70, 229) # Indigo
            for p in cell.text_frame.paragraphs:
                p.font.bold = True
                p.font.color.rgb = RGBColor(255, 255, 255)
                p.font.size = Pt(14)
                
        metrics = [
            ("Total Aggregated Revenue", f"${kpis.get('total_revenue', 0.0):,.2f}"),
            ("Total Operational Profit", f"${kpis.get('total_profit', 0.0):,.2f}"),
            ("Calculated Profit Margin", f"{kpis.get('profit_margin', 0.0):.2f}%"),
            ("Month-on-Month Growth Rate", f"{kpis.get('growth_rate', 0.0):+.2f}%")
        ]
        
        for row_idx, (metric, val) in enumerate(metrics, start=1):
            cell_name = table.cell(row_idx, 0)
            cell_val = table.cell(row_idx, 1)
            cell_name.text = metric
            cell_val.text = val
            
            # Format
            for cell in (cell_name, cell_val):
                cell.fill.solid()
                cell.fill.fore_color.rgb = RGBColor(243, 244, 246) if row_idx % 2 == 0 else RGBColor(255, 255, 255)
                for p in cell.text_frame.paragraphs:
                    p.font.size = Pt(12)
                    p.font.color.rgb = RGBColor(55, 65, 81)
                    p.font.name = "Arial"

        # 3. Slide 3: Top Products & Recommendations
        slide = prs.slides.add_slide(prs.slide_layouts[5])
        title = slide.shapes.title
        title.text = "Strategic Growth Recommendations"
        title.text_frame.paragraphs[0].font.color.rgb = RGBColor(30, 27, 75)
        title.text_frame.paragraphs[0].font.bold = True

        # Left TextBox: Top Products
        txBox_left = slide.shapes.add_textbox(Inches(1), Inches(2), Inches(3.8), Inches(4))
        tf_left = txBox_left.text_frame
        tf_left.word_wrap = True
        
        p = tf_left.add_paragraph()
        p.text = "Top Revenue Drivers:"
        p.font.bold = True
        p.font.size = Pt(16)
        p.font.color.rgb = RGBColor(79, 70, 229)
        
        for p_item in top_products[:4]:
            p = tf_left.add_paragraph()
            p.text = f"• {p_item.get('name')}: ${p_item.get('revenue', 0.0):,.2f}"
            p.font.size = Pt(12)
            p.font.color.rgb = RGBColor(55, 65, 81)
            
        # Right TextBox: Recommendations
        txBox_right = slide.shapes.add_textbox(Inches(5.2), Inches(2), Inches(3.8), Inches(4))
        tf_right = txBox_right.text_frame
        tf_right.word_wrap = True
        
        p = tf_right.add_paragraph()
        p.text = "Consultant Action Plan:"
        p.font.bold = True
        p.font.size = Pt(16)
        p.font.color.rgb = RGBColor(79, 70, 229)
        
        for idx, rec in enumerate(recommendations[:4], 1):
            p = tf_right.add_paragraph()
            p.text = f"{idx}. {rec}"
            p.font.size = Pt(11)
            p.font.color.rgb = RGBColor(55, 65, 81)
            
        prs.save(file_path)
        return file_path

import docx
from docx.shared import Inches, Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT, WD_ALIGN_VERTICAL
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
import re

def set_cell_background(cell, fill_hex):
    tcPr = cell._element.get_or_add_tcPr()
    shd = OxmlElement('w:shd')
    shd.set(qn('w:val'), 'clear')
    shd.set(qn('w:color'), 'auto')
    shd.set(qn('w:fill'), fill_hex)
    tcPr.append(shd)

def set_cell_margins(cell, top=100, bottom=100, left=150, right=150):
    tcPr = cell._element.get_or_add_tcPr()
    tcMar = OxmlElement('w:tcMar')
    for m, val in [('top', top), ('bottom', bottom), ('left', left), ('right', right)]:
        node = OxmlElement(f'w:{m}')
        node.set(qn('w:w'), str(val))
        node.set(qn('w:type'), 'dxa')
        tcMar.append(node)
    tcPr.append(tcMar)

def create_report_document():
    doc = docx.Document()
    
    # Page setup - Standard Letter / A4 with 1 inch margins
    for section in doc.sections:
        section.top_margin = Inches(1)
        section.bottom_margin = Inches(1)
        section.left_margin = Inches(1)
        section.right_margin = Inches(1)
        section.page_width = Inches(8.5)
        section.page_height = Inches(11.0)
        
        # Header / Footer
        footer = section.footer
        f_p = footer.paragraphs[0]
        f_p.alignment = WD_ALIGN_PARAGRAPH.RIGHT
        f_run = f_p.add_run("SmartDine AI — B.Tech Project Report (Major Project 12)")
        f_run.font.name = 'Calibri'
        f_run.font.size = Pt(8.5)
        f_run.font.color.rgb = RGBColor(128, 128, 128)

    # Styles
    styles = doc.styles
    normal_style = styles['Normal']
    normal_style.font.name = 'Calibri'
    normal_style.font.size = Pt(11)
    normal_style.font.color.rgb = RGBColor(40, 40, 40)
    normal_style.paragraph_format.line_spacing = 1.15
    normal_style.paragraph_format.space_after = Pt(6)

    # Read the markdown source
    with open('SMARTDINE_AI_COMPLETE_PROJECT_REPORT_REVISED.md', 'r', encoding='utf-8') as f:
        md_text = f.read()

    lines = md_text.split('\n')
    
    in_code_block = False
    code_lines = []
    in_table = False
    table_lines = []
    
    def flush_table(t_lines):
        if not t_lines:
            return
        # Parse table markdown lines
        rows = []
        for l in t_lines:
            if re.match(r'^\s*\|?\s*[-:]+[-| :]*$', l):
                continue # divider line
            parts = [c.strip() for c in l.strip().strip('|').split('|')]
            if parts and any(parts):
                rows.append(parts)
        
        if not rows:
            return

        col_count = max(len(r) for r in rows)
        table = doc.add_table(rows=len(rows), cols=col_count)
        table.alignment = WD_TABLE_ALIGNMENT.CENTER
        
        for r_idx, row_data in enumerate(rows):
            is_header = (r_idx == 0)
            row = table.rows[r_idx]
            for c_idx in range(col_count):
                val = row_data[c_idx] if c_idx < len(row_data) else ""
                cell = row.cells[c_idx]
                cell.text = val
                set_cell_margins(cell, top=100, bottom=100, left=120, right=120)
                cell.vertical_alignment = WD_ALIGN_VERTICAL.CENTER
                
                # Format cell text
                p = cell.paragraphs[0]
                p.paragraph_format.space_after = Pt(2)
                p.paragraph_format.line_spacing = 1.05
                for run in p.runs:
                    run.font.name = 'Calibri'
                    if is_header:
                        run.font.bold = True
                        run.font.size = Pt(10)
                        run.font.color.rgb = RGBColor(255, 255, 255)
                    else:
                        run.font.size = Pt(9.5)
                        run.font.color.rgb = RGBColor(45, 45, 45)
                
                # Header shading
                if is_header:
                    set_cell_background(cell, "1E293B") # Dark slate
                else:
                    if r_idx % 2 == 1:
                        set_cell_background(cell, "F8FAFC") # light alternate
                    else:
                        set_cell_background(cell, "FFFFFF")
        
        # Add space after table
        p_space = doc.add_paragraph()
        p_space.paragraph_format.space_after = Pt(6)

    def flush_code(c_lines):
        if not c_lines:
            return
        code_text = '\n'.join(c_lines)
        p = doc.add_paragraph()
        p.paragraph_format.left_indent = Inches(0.25)
        p.paragraph_format.space_after = Pt(8)
        p.paragraph_format.line_spacing = 1.0
        
        run = p.add_run(code_text)
        run.font.name = 'Consolas'
        run.font.size = Pt(9.0)
        run.font.color.rgb = RGBColor(30, 41, 59)

    i = 0
    total_lines = len(lines)
    
    while i < total_lines:
        line = lines[i]
        
        # Check code block toggle
        if line.strip().startswith('```'):
            if in_code_block:
                in_code_block = False
                flush_code(code_lines)
                code_lines = []
            else:
                if in_table:
                    in_table = False
                    flush_table(table_lines)
                    table_lines = []
                in_code_block = True
                code_lines = []
            i += 1
            continue
            
        if in_code_block:
            code_lines.append(line)
            i += 1
            continue

        # Check table line
        if line.strip().startswith('|'):
            in_table = True
            table_lines.append(line)
            i += 1
            continue
        else:
            if in_table:
                in_table = False
                flush_table(table_lines)
                table_lines = []

        # Check Headings
        if line.startswith('# '):
            h = doc.add_heading(line[2:].strip(), level=1)
            h.paragraph_format.space_before = Pt(14)
            h.paragraph_format.space_after = Pt(6)
            for r in h.runs:
                r.font.name = 'Calibri'
                r.font.size = Pt(20)
                r.font.bold = True
                r.font.color.rgb = RGBColor(15, 23, 42)
        elif line.startswith('## '):
            h = doc.add_heading(line[3:].strip(), level=2)
            h.paragraph_format.space_before = Pt(12)
            h.paragraph_format.space_after = Pt(4)
            for r in h.runs:
                r.font.name = 'Calibri'
                r.font.size = Pt(15)
                r.font.bold = True
                r.font.color.rgb = RGBColor(30, 41, 59)
        elif line.startswith('### '):
            h = doc.add_heading(line[4:].strip(), level=3)
            h.paragraph_format.space_before = Pt(9)
            h.paragraph_format.space_after = Pt(3)
            for r in h.runs:
                r.font.name = 'Calibri'
                r.font.size = Pt(12.5)
                r.font.bold = True
                r.font.color.rgb = RGBColor(51, 65, 85)
        elif line.startswith('#### '):
            h = doc.add_heading(line[5:].strip(), level=4)
            h.paragraph_format.space_before = Pt(6)
            h.paragraph_format.space_after = Pt(2)
            for r in h.runs:
                r.font.name = 'Calibri'
                r.font.size = Pt(11)
                r.font.bold = True
                r.font.color.rgb = RGBColor(71, 85, 105)
        elif line.strip() == '---':
            # Separator / Divider
            p = doc.add_paragraph()
            p.paragraph_format.space_after = Pt(8)
            p.paragraph_format.space_before = Pt(8)
            r = p.add_run("_________________________________________________________________________________")
            r.font.color.rgb = RGBColor(203, 213, 225)
            r.font.size = Pt(8)
        elif line.strip().startswith('- ') or line.strip().startswith('* '):
            # Bullet point
            item_text = line.strip()[2:]
            p = doc.add_paragraph(style='List Bullet')
            p.paragraph_format.space_after = Pt(3)
            p.paragraph_format.line_spacing = 1.15
            # Bold processing inside bullet
            sub_parts = re.split(r'(\*\*[^*]+\*\*)', item_text)
            for sp in sub_parts:
                if sp.startswith('**') and sp.endswith('**'):
                    run = p.add_run(sp[2:-2])
                    run.bold = True
                else:
                    run = p.add_run(sp)
                run.font.name = 'Calibri'
        elif re.match(r'^\d+\.\s+', line.strip()):
            # Numbered list
            m = re.match(r'^(\d+\.)\s+(.*)', line.strip())
            p = doc.add_paragraph(style='List Number')
            p.paragraph_format.space_after = Pt(3)
            p.paragraph_format.line_spacing = 1.15
            content = m.group(2)
            sub_parts = re.split(r'(\*\*[^*]+\*\*)', content)
            for sp in sub_parts:
                if sp.startswith('**') and sp.endswith('**'):
                    run = p.add_run(sp[2:-2])
                    run.bold = True
                else:
                    run = p.add_run(sp)
                run.font.name = 'Calibri'
        elif line.strip() == '':
            pass
        else:
            # Regular paragraph
            p = doc.add_paragraph()
            p.paragraph_format.space_after = Pt(6)
            p.paragraph_format.line_spacing = 1.15
            sub_parts = re.split(r'(\*\*[^*]+\*\*)', line)
            for sp in sub_parts:
                if sp.startswith('**') and sp.endswith('**'):
                    run = p.add_run(sp[2:-2])
                    run.bold = True
                else:
                    run = p.add_run(sp)
                run.font.name = 'Calibri'
        
        i += 1

    # End of file checks
    if in_table:
        flush_table(table_lines)
    if in_code_block:
        flush_code(code_lines)

    doc.save('SmartDine_AI_Final_Project_Report.docx')
    print('SUCCESS: SmartDine_AI_Final_Project_Report.docx successfully created.')

if __name__ == '__main__':
    create_report_document()

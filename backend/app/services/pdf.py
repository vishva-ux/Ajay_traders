from decimal import Decimal
from io import BytesIO

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

from app.models import BusinessSetting, Invoice


def _fmt_inr(value: Decimal | float | int) -> str:
    amount = Decimal(str(value)).quantize(Decimal("0.01"))
    sign = "-" if amount < 0 else ""
    abs_str = f"{abs(amount):.2f}"
    integer_part, decimal_part = abs_str.split(".")
    if len(integer_part) > 3:
        last_three = integer_part[-3:]
        rest = integer_part[:-3]
        groups = []
        while len(rest) > 2:
            groups.append(rest[-2:])
            rest = rest[:-2]
        if rest:
            groups.append(rest)
        integer_part = ",".join(reversed(groups)) + "," + last_three
    return f"{sign}Rs. {integer_part}.{decimal_part}"


def generate_invoice_pdf(invoice: Invoice, biz: BusinessSetting) -> bytes:
    buffer = BytesIO()
    doc = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        rightMargin=14 * mm,
        leftMargin=14 * mm,
        topMargin=14 * mm,
        bottomMargin=14 * mm,
        title=f"Invoice {invoice.invoice_number}",
    )

    styles = getSampleStyleSheet()
    title_style = ParagraphStyle(
        "BizTitle",
        parent=styles["Heading1"],
        fontSize=18,
        leading=22,
        alignment=1,
        textColor=colors.black,
        spaceAfter=2,
    )
    sub_style = ParagraphStyle(
        "BizSub",
        parent=styles["Normal"],
        fontSize=9.5,
        leading=13,
        alignment=1,
        textColor=colors.HexColor("#222222"),
    )
    badge_style = ParagraphStyle(
        "TaxBadge",
        parent=styles["Normal"],
        fontSize=11,
        leading=15,
        alignment=1,
        textColor=colors.black,
        fontName="Helvetica-Bold",
    )
    normal_style = ParagraphStyle(
        "CellNormal",
        parent=styles["Normal"],
        fontSize=9.5,
        leading=12,
        textColor=colors.black,
    )
    bold_style = ParagraphStyle(
        "CellBold",
        parent=styles["Normal"],
        fontSize=9.5,
        leading=12,
        fontName="Helvetica-Bold",
        textColor=colors.black,
    )

    elements = []
    elements.append(Paragraph(f"<b>{biz.business_name.upper()}</b>", title_style))
    elements.append(Paragraph(biz.tagline, sub_style))
    elements.append(Paragraph(biz.address, sub_style))
    elements.append(Paragraph(f"Ph: {biz.phone}" + (f" | GSTIN: {biz.gstin}" if biz.gstin else ""), sub_style))
    elements.append(Spacer(1, 4 * mm))

    badge_table = Table([[Paragraph("TAX INVOICE", badge_style)]], colWidths=[182 * mm])
    badge_table.setStyle(
        TableStyle(
            [
                ("BOX", (0, 0), (-1, -1), 0.8, colors.black),
                ("BACKGROUND", (0, 0), (-1, -1), colors.HexColor("#F2F4F7")),
                ("TOPPADDING", (0, 0), (-1, -1), 4),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
            ]
        )
    )
    elements.append(badge_table)
    elements.append(Spacer(1, 3 * mm))

    inv_date_str = invoice.invoice_date.strftime("%d-%m-%Y")
    customer_lines = [f"<b>Customer:</b> {invoice.customer_name}"]
    if invoice.customer_phone:
        customer_lines.append(f"<b>Phone:</b> {invoice.customer_phone}")
    if invoice.customer_address:
        customer_lines.append(f"<b>Address:</b> {invoice.customer_address}")

    meta_table = Table(
        [
            [
                Paragraph(f"<b>Invoice No.:</b> {invoice.invoice_number}", normal_style),
                Paragraph(f"<b>Date:</b> {inv_date_str}", normal_style),
            ],
            [Paragraph("<br/>".join(customer_lines), normal_style), Paragraph("", normal_style)],
        ],
        colWidths=[112 * mm, 70 * mm],
    )
    meta_table.setStyle(
        TableStyle(
            [
                ("BOX", (0, 0), (-1, -1), 0.6, colors.black),
                ("LINEBELOW", (0, 0), (-1, 0), 0.4, colors.HexColor("#CCCCCC")),
                ("SPAN", (0, 1), (1, 1)),
                ("TOPPADDING", (0, 0), (-1, -1), 5),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
                ("LEFTPADDING", (0, 0), (-1, -1), 6),
                ("RIGHTPADDING", (0, 0), (-1, -1), 6),
            ]
        )
    )
    elements.append(meta_table)
    elements.append(Spacer(1, 3 * mm))

    # Product table (strictly NO HSN/SAC, NO Scheme, NO Box Rate)
    table_data = [
        [
            Paragraph("<b>Sl. No</b>", bold_style),
            Paragraph("<b>Description of Goods</b>", bold_style),
            Paragraph("<b>Qty</b>", bold_style),
            Paragraph("<b>Rate</b>", bold_style),
            Paragraph("<b>Amount</b>", bold_style),
        ]
    ]
    for item in invoice.items:
        table_data.append(
            [
                Paragraph(str(item.sl_no), normal_style),
                Paragraph(item.product_name, normal_style),
                Paragraph(str(item.quantity), normal_style),
                Paragraph(_fmt_inr(item.rate), normal_style),
                Paragraph(_fmt_inr(item.amount), normal_style),
            ]
        )

    items_table = Table(
        table_data,
        colWidths=[15 * mm, 89 * mm, 18 * mm, 28 * mm, 32 * mm],
        repeatRows=1,
    )
    items_table.setStyle(
        TableStyle(
            [
                ("GRID", (0, 0), (-1, -1), 0.5, colors.black),
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#F2F4F7")),
                ("ALIGN", (0, 0), (0, -1), "CENTER"),
                ("ALIGN", (2, 0), (2, -1), "RIGHT"),
                ("ALIGN", (3, 0), (4, -1), "RIGHT"),
                ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
                ("TOPPADDING", (0, 0), (-1, -1), 5),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
                ("LEFTPADDING", (0, 0), (-1, -1), 5),
                ("RIGHTPADDING", (0, 0), (-1, -1), 5),
            ]
        )
    )
    elements.append(items_table)
    elements.append(Spacer(1, 3 * mm))

    # Totals section
    gst_rate = Decimal(str(invoice.gst_rate)).normalize()
    totals_rows = [
        ["Sub Total", _fmt_inr(invoice.subtotal)],
    ]
    if invoice.tax_type == "IGST":
        totals_rows.append([f"IGST ({gst_rate:f}%)", _fmt_inr(invoice.igst_amount)])
    else:
        half = (gst_rate / Decimal("2")).normalize()
        totals_rows.append([f"CGST ({half:f}%)", _fmt_inr(invoice.cgst_amount)])
        totals_rows.append([f"SGST ({half:f}%)", _fmt_inr(invoice.sgst_amount)])
    if invoice.round_off_enabled:
        totals_rows.append(["Round Off", _fmt_inr(invoice.round_off_amount)])
    totals_rows.append(["Grand Total", _fmt_inr(invoice.grand_total)])

    formatted_totals = [
        [
            Paragraph(f"<b>{label}</b>" if idx == len(totals_rows) - 1 else label, bold_style if idx == len(totals_rows) - 1 else normal_style),
            Paragraph(f"<b>{val}</b>" if idx == len(totals_rows) - 1 else val, bold_style if idx == len(totals_rows) - 1 else normal_style),
        ]
        for idx, (label, val) in enumerate(totals_rows)
    ]
    totals_table = Table(formatted_totals, colWidths=[132 * mm, 50 * mm])
    totals_table.setStyle(
        TableStyle(
            [
                ("GRID", (0, 0), (-1, -1), 0.5, colors.black),
                ("ALIGN", (0, 0), (0, -1), "RIGHT"),
                ("ALIGN", (1, 0), (1, -1), "RIGHT"),
                ("BACKGROUND", (0, -1), (-1, -1), colors.HexColor("#F2F4F7")),
                ("TOPPADDING", (0, 0), (-1, -1), 4),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
                ("LEFTPADDING", (0, 0), (-1, -1), 6),
                ("RIGHTPADDING", (0, 0), (-1, -1), 6),
            ]
        )
    )
    elements.append(totals_table)
    elements.append(Spacer(1, 3 * mm))

    words_table = Table(
        [[Paragraph(f"<b>Amount Chargeable (in words):</b><br/>{invoice.amount_in_words}", normal_style)]],
        colWidths=[182 * mm],
    )
    words_table.setStyle(
        TableStyle(
            [
                ("BOX", (0, 0), (-1, -1), 0.6, colors.black),
                ("TOPPADDING", (0, 0), (-1, -1), 5),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
                ("LEFTPADDING", (0, 0), (-1, -1), 6),
                ("RIGHTPADDING", (0, 0), (-1, -1), 6),
            ]
        )
    )
    elements.append(words_table)

    doc.build(elements)
    return buffer.getvalue()

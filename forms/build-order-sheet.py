# Builds forms/Client-Order-and-Setup-Sheet.pdf: one fillable sheet for any client, any product.
# Needs reportlab (run in a venv: pip install "reportlab<4.3").
from reportlab.pdfgen import canvas
from reportlab.lib.pagesizes import letter
from reportlab.lib.colors import HexColor, black, white
import os

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'Client-Order-and-Setup-Sheet.pdf')
W, H = letter
M = 48
ORANGE = HexColor('#e8590c')
GREY = HexColor('#555555')
FIELD_BG = HexColor('#fff7ed')

c = canvas.Canvas(OUT, pagesize=letter)
c.setTitle('Griffin Creative Labs: order and setup sheet')
n = [0]
y = [H - M]
page_no = [1]

def footer():
    c.setFont('Helvetica', 8); c.setFillColor(GREY)
    c.drawString(M, 28, 'Griffin Creative Labs  |  (503) 779-8493  |  203 SE 7th St, Sublimity, OR 97385')
    c.drawRightString(W - M, 28, f'Page {page_no[0]}')

def new_page():
    footer(); c.showPage(); page_no[0] += 1; y[0] = H - M

def need(h):
    if y[0] - h < 50: new_page()

def heading(text):
    need(110)
    y[0] -= 10
    c.setFillColor(ORANGE); c.setFont('Helvetica-Bold', 12)
    c.drawString(M, y[0], text.upper())
    c.setStrokeColor(ORANGE); c.setLineWidth(1); c.line(M, y[0] - 4, W - M, y[0] - 4)
    y[0] -= 18

def note(text, size=9):
    c.setFillColor(GREY); c.setFont('Helvetica-Oblique', size)
    for para in text.split('\n'):
        words, cur = para.split(), ''
        for w in words:
            t = (cur + ' ' + w).strip()
            if c.stringWidth(t, 'Helvetica-Oblique', size) > W - 2 * M:
                need(14); c.setFont('Helvetica-Oblique', size); c.setFillColor(GREY); c.drawString(M, y[0], cur); y[0] -= 12; cur = w
            else: cur = t
        need(14); c.setFont('Helvetica-Oblique', size); c.setFillColor(GREY); c.drawString(M, y[0], cur); y[0] -= 12
    y[0] -= 2

def field(label, h=22, hint=None, name=None, multiline=False):
    need(h + 22)
    c.setFillColor(black); c.setFont('Helvetica-Bold', 9.5)
    c.drawString(M, y[0], label)
    if hint:
        c.setFillColor(GREY); c.setFont('Helvetica', 8.5)
        c.drawString(M + c.stringWidth(label, 'Helvetica-Bold', 9.5) + 6, y[0], hint)
    y[0] -= 4
    n[0] += 1
    c.acroForm.textfield(name=name or f'f{n[0]}', x=M, y=y[0] - h, width=W - 2 * M, height=h,
                         borderStyle='solid', borderColor=HexColor('#d4b8a0'), fillColor=FIELD_BG,
                         textColor=black, fontSize=10 if not multiline else 9.5, borderWidth=0.8,
                         fieldFlags='multiline' if multiline else '', forceBorder=True)
    y[0] -= h + 12

def pair(l1, l2, name1, name2, hint1=None, hint2=None):
    need(46)
    half = (W - 2 * M - 12) / 2
    for i, (lab, nm, hint) in enumerate(((l1, name1, hint1), (l2, name2, hint2))):
        x = M + i * (half + 12)
        c.setFillColor(black); c.setFont('Helvetica-Bold', 9.5); c.drawString(x, y[0], lab)
        if hint:
            c.setFillColor(GREY); c.setFont('Helvetica', 8.5)
            c.drawString(x + c.stringWidth(lab, 'Helvetica-Bold', 9.5) + 6, y[0], hint)
        c.acroForm.textfield(name=nm, x=x, y=y[0] - 4 - 22, width=half, height=22, borderStyle='solid',
                             borderColor=HexColor('#d4b8a0'), fillColor=FIELD_BG, textColor=black,
                             fontSize=10, borderWidth=0.8, forceBorder=True)
    y[0] -= 4 + 22 + 12

def check(label, name):
    need(20)
    c.acroForm.checkbox(name=name, x=M, y=y[0] - 3, size=13, borderColor=HexColor('#d4b8a0'),
                        fillColor=FIELD_BG, textColor=black, borderWidth=1, buttonStyle='check', forceBorder=True)
    c.setFillColor(black); c.setFont('Helvetica', 9.5)
    # wrap long labels
    words, line, lines = label.split(), '', []
    for w in words:
        t = (line + ' ' + w).strip()
        if c.stringWidth(t, 'Helvetica', 9.5) > W - 2 * M - 24: lines.append(line); line = w
        else: line = t
    lines.append(line)
    for i, l in enumerate(lines):
        c.drawString(M + 22, y[0] - i * 12, l)
    y[0] -= 12 * len(lines) + 8


def line(text, size=9.5, font='Helvetica', color=black, gap=12):
    need(gap + 2); c.setFillColor(color); c.setFont(font, size); c.drawString(M, y[0], text); y[0] -= gap

def product(label, price, name):
    need(22)
    c.acroForm.checkbox(name=name, x=M, y=y[0] - 3, size=13, borderColor=HexColor('#d4b8a0'),
                        fillColor=FIELD_BG, textColor=black, borderWidth=1, buttonStyle='check', forceBorder=True)
    c.setFillColor(black); c.setFont('Helvetica-Bold', 10); c.drawString(M + 22, y[0], label)
    c.setFont('Helvetica', 10); c.drawRightString(W - M, y[0], price)
    y[0] -= 20

# ---- Header
c.setFillColor(ORANGE); c.setFont('Helvetica-Bold', 20); c.drawString(M, y[0] - 6, 'Griffin Creative Labs')
c.setFillColor(GREY); c.setFont('Helvetica', 9)
c.drawRightString(W - M, y[0] - 2, '203 SE 7th St, Sublimity, OR 97385')
c.drawRightString(W - M, y[0] - 14, '(503) 779-8493  |  hello@griffincreativelab.com')
y[0] -= 30
c.setFillColor(black); c.setFont('Helvetica-Bold', 14); c.drawString(M, y[0], 'Order and Setup Sheet'); y[0] -= 18
note('Your receipt comes from Stripe when you pay. This sheet lists what you ordered and the information I need to start.')

pair('Business name', 'Date', 'client_business', 'date')
pair('Your name', 'Your phone', 'client_name', 'client_phone')
pair('Your email', 'Order reference (if any)', 'client_email', 'order_ref')

heading('1. What you ordered')
product('Starter Assessment', '$397 one time', 'p_starter')
product('Deep Assessment', '$1,497 one time', 'p_deep')
product('Website Audit', '$297 one time', 'p_audit')
product('Google Rank Build', '$447 per month', 'p_rank')
product('Foundation Plan', '$497 per month + $500 setup', 'p_foundation')
product('Growth Plan (includes the text assistant)', '$997 per month + $500 setup', 'p_growth')
product('Complete Plan (includes the text assistant)', '$1,397 per month + $750 setup', 'p_complete')
product('Missed-Call Text Assistant (on its own)', '$799 to start, then $299 per month', 'p_text')
pair('Total due today', 'Paid with', 'total_due', 'paid_with', hint2='(online link / other)')
note('Monthly services are month to month and you can cancel any time. One-time services are paid once. I never promise a result or a ranking.')

heading('2. About your business')
pair('Name as customers know it', 'Type of business', 'biz_name', 'biz_type')
pair('Address', 'Website', 'biz_address', 'biz_website')
pair('Main phone number', 'Email for messages and reports', 'biz_phone', 'biz_email')
field('Opening hours', hint='including lunch and holidays', h=30, multiline=True, name='biz_hours')

heading('3. Questions for the assessments')
note('Starter and Deep Assessment: rough answers are fine. Never send customer, patient or policy records, passwords or card numbers.')
qs = ['What do you do, where, and how many people work there?',
      'Where do most new customers come from today? A rough split is fine.',
      'About how many calls and inquiries come in a month, and who answers them?',
      "What happens when someone reaches out and doesn't book? Who follows up, and when?",
      'About how much is a new customer worth to you in the first year?',
      'What are your busiest and slowest months?',
      'How do you ask past customers to come back or leave a review?',
      'What software do you use for scheduling, phones and email?',
      'What frustrates you most about the business right now?',
      'If this found one thing worth fixing, what would you want it to be?']
for i, q in enumerate(qs, 1):
    field(f'{i}. {q}', h=26, multiline=True, name=f'q{i}')

heading('4. Website Audit and Google Rank Build')
field('Website address, and one thing about it that bothers you', h=30, multiline=True, name='site_issue')
field('Main services, and the towns you want to be found in', h=30, multiline=True, name='rank_services')
check('I added hello@griffincreativelab.com as a Manager on our Google Business Profile (never send a password).', 'gbp_manager')

heading('5. Monthly plans (Foundation, Growth, Complete)')
note('Nothing is posted or sent in your name until you have seen it.')
check('About 10 real photos of the office and team sent.', 'm_photos')
check('Correct opening hours confirmed, including lunch and holidays.', 'm_hours')
field('Services (and insurance plans accepted, or lines of insurance written)', h=30, multiline=True, name='m_services')
field('Can your software email a group of past customers? Which software?', h=26, multiline=True, name='m_software')

heading('6. Missed-Call Text Assistant')
note('The assistant states ONLY what is written here. Anything else, it tells the caller a person will follow up.\n'
     'Dental and medical offices: we switch it on only after the privacy and texting rules for your office are confirmed.')
field('What you do', h=40, multiline=True, name='t_do')
field('What you do NOT do or do not take', h=34, multiline=True, name='t_dont')
pair('Office phone to give callers', 'Any price you allow quoted', 't_phone', 't_price', hint2='(blank if none)')
field('Anything it must never say or promise', h=30, multiline=True, name='t_never')
pair('Your phone company', 'Rings before forwarding', 't_carrier', 't_rings', hint2='(3 or 4)')
check('I understand the texts come from an automated assistant, callers can reply STOP, and there are no missed-call texts from 9 pm to 8 am.', 't_ok1')
check('I understand it can make mistakes, and I will read each lead before calling back.', 't_ok2')
check('I read the facts above and approve them. Unanswered calls will forward to the texting number while forwarding is on.', 't_ok3')

heading('Notes')
field('Anything else I should know', h=60, multiline=True, name='notes')
note('Thank you for your business.', 9)
footer()
c.save()
print(OUT)

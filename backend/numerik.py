import numpy as np
import pandas as pd
import sympy as sp
from fpdf import FPDF

def parse_function(func_str):
    """Mengubah string fungsi menjadi objek fungsi python"""
    x = sp.Symbol('x')
    try:
        # Jika user memasukkan format "f(x) = ...", ambil bagian kanannya saja
        if '=' in func_str:
            func_str = func_str.split('=', 1)[1].strip()
            
        # Replace common math notations
        func_str = func_str.replace('^', '**')
        # Parse expression
        expr = sp.sympify(func_str)
        # Convert to python function
        f = sp.lambdify(x, expr, "numpy")
        return f, str(expr)
    except Exception as e:
        return None, None

def bisection_method(f, a, b, tol, max_iter):
    results = []
    fa = f(a)
    fb = f(b)
    
    if fa * fb >= 0:
        return None, "f(a) dan f(b) harus memiliki tanda yang berbeda (f(a) * f(b) < 0)"
    
    c_prev = a
    for i in range(1, max_iter + 1):
        c = (a + b) / 2
        fc = f(c)
        
        error = abs(b - a) / 2 if i == 1 else abs(c - c_prev)
        c_prev = c
        
        results.append({
            'Iterasi': i,
            'a': float(a),
            'b': float(b),
            'c': float(c),
            'f(a)': float(fa),
            'f(b)': float(fb),
            'f(c)': float(fc),
            'Error': float(error)
        })
        
        if error < tol or abs(fc) < 1e-15:
            break
            
        if fa * fc < 0:
            b = c
            fb = fc
        else:
            a = c
            fa = fc
            
    return results, None

def regula_falsi_method(f, a, b, tol, max_iter):
    results = []
    fa = f(a)
    fb = f(b)
    
    if fa * fb >= 0:
        return None, "f(a) dan f(b) harus memiliki tanda yang berbeda (f(a) * f(b) < 0)"
    
    c_prev = a
    for i in range(1, max_iter + 1):
        # Sesuai dengan rumus persis di gambar
        c = (a * fb - b * fa) / (fb - fa)
        fc = f(c)
        
        error = abs(c - c_prev) if i > 1 else abs(b - a)
        c_prev = c
        
        results.append({
            'Iterasi': i,
            'a': float(a),
            'b': float(b),
            'c': float(c),
            'f(a)': float(fa),
            'f(b)': float(fb),
            'f(c)': float(fc),
            'Error': float(error)
        })
        
        if error < tol or abs(fc) < 1e-15:
            break
            
        if fa * fc < 0:
            b = c
            fb = fc
        else:
            a = c
            fa = fc
            
    return results, None

def create_pdf(results_bisect, results_regula, func_str, a, b, tol):
    pdf = FPDF()
    pdf.add_page()
    pdf.set_font("Helvetica", 'B', 16)
    pdf.cell(190, 10, txt="Laporan Komputasi Numerik - Pencarian Akar", ln=1, align='C')
    pdf.ln(5)
    
    pdf.set_font("Helvetica", size=12)
    pdf.cell(190, 8, txt=f"Fungsi: f(x) = {func_str}", ln=1, align='L')
    pdf.cell(190, 8, txt=f"Interval Awal: [{a}, {b}]", ln=1, align='L')
    pdf.cell(190, 8, txt=f"Toleransi Error: {tol}", ln=1, align='L')
    
    def add_table(results, title):
        if not results: return
        df = pd.DataFrame(results)
        
        pdf.ln(5)
        pdf.set_font("Helvetica", 'B', 12)
        pdf.cell(190, 10, txt=title, ln=1, align='L')
        pdf.set_font("Helvetica", size=8)
        
        cols = df.columns
        col_width = 190 / len(cols)
        
        # Header
        pdf.set_font("Helvetica", 'B', 8)
        for col in cols:
            pdf.cell(col_width, 8, txt=str(col), border=1, align='C')
        pdf.ln()
        
        # Rows
        pdf.set_font("Helvetica", size=8)
        for i in range(len(df)):
            for col in cols:
                val = df.iloc[i][col]
                if isinstance(val, float):
                    txt = f"{val:.6f}"
                else:
                    txt = str(val)
                pdf.cell(col_width, 8, txt=txt, border=1, align='C')
            pdf.ln()

    if results_bisect:
        add_table(results_bisect, "1. Metode Bisection")
    if results_regula:
        add_table(results_regula, "2. Metode Regula Falsi")
        
    return pdf.output(dest='S')

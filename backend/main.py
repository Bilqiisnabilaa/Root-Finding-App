from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from fastapi.responses import Response
import pandas as pd
import io

from .numerik import parse_function, bisection_method, regula_falsi_method, create_pdf

app = FastAPI(title="Root Finding API")

# Allow CORS for local frontend testing
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Adjust in production
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

class CalculateRequest(BaseModel):
    function: str
    a: float
    b: float
    tolerance: float
    max_iter: int
    method: str

@app.post("/api/calculate")
def calculate(req: CalculateRequest):
    f, expr_str = parse_function(req.function)
    if f is None:
        raise HTTPException(status_code=400, detail="Invalid function format")
        
    try:
        fa = f(req.a)
        fb = f(req.b)
        if fa * fb >= 0:
            raise HTTPException(status_code=400, detail=f"Error Interval: f({req.a})={fa:.4f} and f({req.b})={fb:.4f}. Signs must be different.")
    except Exception as e:
        if isinstance(e, HTTPException):
            raise e
        raise HTTPException(status_code=400, detail=f"Error evaluating function: {str(e)}")

    res_bisection = None
    res_regula = None
    
    if req.method in ["Bisection", "Bandingkan Keduanya"]:
        res_bisection, err = bisection_method(f, req.a, req.b, req.tolerance, req.max_iter)
        if err:
            raise HTTPException(status_code=400, detail=err)
            
    if req.method in ["Regula Falsi", "Bandingkan Keduanya"]:
        res_regula, err = regula_falsi_method(f, req.a, req.b, req.tolerance, req.max_iter)
        if err:
            raise HTTPException(status_code=400, detail=err)
            
    # Generate points for graph
    import numpy as np
    padding = abs(req.b - req.a) * 0.3
    x_vals = np.linspace(req.a - padding, req.b + padding, 100)
    y_vals = f(x_vals)
    
    graph_points = [{"x": float(x), "y": float(y)} for x, y in zip(x_vals, y_vals)]

    return {
        "expression": expr_str,
        "bisection": res_bisection,
        "regula_falsi": res_regula,
        "graph_points": graph_points
    }

class ExportRequest(BaseModel):
    function: str
    a: float
    b: float
    tolerance: float
    max_iter: int
    method: str

@app.post("/api/export/pdf")
def export_pdf(req: ExportRequest):
    f, expr_str = parse_function(req.function)
    res_bisection = None
    res_regula = None
    if req.method in ["Bisection", "Bandingkan Keduanya"]:
        res_bisection, _ = bisection_method(f, req.a, req.b, req.tolerance, req.max_iter)
    if req.method in ["Regula Falsi", "Bandingkan Keduanya"]:
        res_regula, _ = regula_falsi_method(f, req.a, req.b, req.tolerance, req.max_iter)
        
    pdf_bytes = create_pdf(res_bisection, res_regula, expr_str, req.a, req.b, req.tolerance)
    if isinstance(pdf_bytes, str):
        pdf_bytes = pdf_bytes.encode('latin-1')
    elif isinstance(pdf_bytes, bytearray):
        pdf_bytes = bytes(pdf_bytes)
        
    return Response(
        content=pdf_bytes, 
        media_type="application/pdf",
        headers={"Content-Disposition": "attachment; filename=Laporan_Pencarian_Akar.pdf"}
    )

@app.post("/api/export/excel")
def export_excel(req: ExportRequest):
    f, expr_str = parse_function(req.function)
    res_bisection = None
    res_regula = None
    if req.method in ["Bisection", "Bandingkan Keduanya"]:
        res_bisection, _ = bisection_method(f, req.a, req.b, req.tolerance, req.max_iter)
    if req.method in ["Regula Falsi", "Bandingkan Keduanya"]:
        res_regula, _ = regula_falsi_method(f, req.a, req.b, req.tolerance, req.max_iter)
        
    output = io.BytesIO()
    with pd.ExcelWriter(output, engine='openpyxl') as writer:
        if res_bisection:
            pd.DataFrame(res_bisection).to_excel(writer, index=False, sheet_name='Bisection')
        if res_regula:
            pd.DataFrame(res_regula).to_excel(writer, index=False, sheet_name='Regula Falsi')
            
    excel_data = output.getvalue()
    
    return Response(
        content=excel_data, 
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": "attachment; filename=Laporan_Pencarian_Akar.xlsx"}
    )



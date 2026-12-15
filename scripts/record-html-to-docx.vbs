src = "F:\codex project\team\docs\competition\submission\p0-8-reproduction-record.html"
docx = "F:\codex project\team\docs\competition\submission\p0-8-reproduction-record.docx"
pdf = "F:\codex project\team\docs\competition\submission\p0-8-reproduction-record.pdf"
On Error Resume Next
Set word = CreateObject("Word.Application")
If Err.Number <> 0 Then
  WScript.Echo "NO_WORD:" & Err.Description
  WScript.Quit 1
End If
word.Visible = False
word.DisplayAlerts = 0
Set doc = word.Documents.Open(src, False, True)
If Err.Number <> 0 Then
  WScript.Echo "OPEN_FAILED:" & Err.Description
  word.Quit
  WScript.Quit 1
End If
doc.SaveAs docx, 16
If Err.Number <> 0 Then
  WScript.Echo "DOCX_FAILED:" & Err.Description
Else
  WScript.Echo "DOCX_OK:" & docx
End If
doc.SaveAs pdf, 17
If Err.Number <> 0 Then
  WScript.Echo "PDF_FAILED:" & Err.Description
Else
  WScript.Echo "PDF_OK:" & pdf
End If
doc.Close False
word.Quit

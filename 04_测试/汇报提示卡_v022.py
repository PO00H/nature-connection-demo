"""Render the one-page presenter card from actual V022 recording frames.
Windows authoring only, with ReportLab, PyPDF, and ffmpeg. The printed card
inside the portable folder has embedded Chinese fonts and needs no runtime.
"""
from pathlib import Path
import io,subprocess
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.lib.pagesizes import A4
from reportlab.lib.colors import HexColor
from reportlab.lib.utils import ImageReader
from reportlab.pdfgen import canvas
from pypdf import PdfReader

BASE=Path(__file__).resolve().parents[1]/'05_中期展示'
PDF=BASE/'林湖共息_V022_汇报提示卡.pdf'
VIDEO=BASE/'交互录屏/V022_自动呼吸_模拟心率.mp4'
for k,f in [('CN','msyh.ttc'),('B','msyhbd.ttc'),('Song','STZHONGS.TTF'),('EN','segoeui.ttf'),('EB','segoeuib.ttf')]:
    pdfmetrics.registerFont(TTFont(k,'C:/Windows/Fonts/'+f))
W,H=A4
c=canvas.Canvas(str(PDF),pagesize=A4,pageCompression=1)
c.setTitle('林湖共息   |   V022 中期汇报提示卡')
c.setAuthor('自然联结 VR 交互设计研究')
pine='#133D36'
ink='#1B3532'
soft='#496461'
green='#21695B'
copper='#975123'
line='#CBDAD4'
fog='#EEF5F0'
def word(x,y,s,size=10,font='CN',color=ink,maxw=525,right=False):
    width=pdfmetrics.stringWidth(s,font,size)
    assert width<=maxw+.05,(s,width,maxw)
    if right:x-=width
    assert x>=25 and x+width<W-25,(s,x,width)
    c.setFillColor(HexColor(color));c.setFont(font,size)
    c.drawString(x,H-y,s)
    return x+width
def rule(y,x=35,end=W-35,color=line,weight=.55):
    c.setStrokeColor(HexColor(color));c.setLineWidth(weight)
    c.line(x,H-y,end,H-y)
def band(x,y,w,h,color):
    c.setFillColor(HexColor(color));c.rect(x,H-y-h,w,h,stroke=0,fill=1)
def still(x,y,w,second):
    data=subprocess.check_output(['ffmpeg','-hide_banner','-loglevel','error',
        '-ss',str(second),'-i',str(VIDEO),'-frames:v','1','-vf','scale=800:450',
        '-q:v','2','-f','image2pipe','-c:v','mjpeg','pipe:1'])
    c.drawImage(ImageReader(io.BytesIO(data)),x,H-y-w*9/16,w,w*9/16)
def cite(x,text,url):
    end=word(x,813,text,8.3,'CN',green)
    rule(816,x,end,green,.4)
    c.linkURL(url,(x,H-818,end,H-803),relative=0,thickness=0)

rule(28,color=pine,weight=1.35)
word(35,48,'自然联结 VR 交互设计研究',9.5,'CN',soft)
word(W-35,48,'V022     /     02 MIN',10,'EB',green,right=True)
word(35,86,'林湖共息',31,'Song',pine)
word(W-35,82,'中期汇报提示卡',13,'B',pine,right=True)
word(35,115,'吸气时，自然向我靠近。呼气时，自然因我复苏。',14.5,'Song',pine)
col=(W-35*2-16)/3
for i,(t,stamp,name) in enumerate([(1,'00:00','静坐待机'),(14,'00:11','草木渐生'),(123,'02:00','平稳共息')]):
    x=35+i*(col+8)
    still(x,134,col,t)
    word(x,246,stamp,9.5,'EB',green)
    word(x+36,246,name,9.5,'CN',soft)
word(35,282,'两分钟怎么讲',15,'B',pine)
word(W-35,281,'从点击「自动呼吸」开始计时',9.5,'CN',soft,right=True)
rule(293)
rows=[
 ('准备','先确认输入','在 Mac 上启动网页，检查心率来源与双手。按 F 全屏，静坐几秒。'),
 ('00:00','按 A 开始','“呼吸由网页模拟。先看手掌，再看水面和对岸。”'),
 ('00:20','按 H 净屏','请导师观察一轮往返。吸气时雾与水光靠近，呼气时岸边先回暖。'),
 ('01:00','缓慢抬手','摊开手掌，停一会再放下。让导师区分手部动作、心率波光和呼吸。'),
 ('01:40','按 H 显示进度','“呼吸逐渐放慢。比如 72 BPM 时，一轮约跨十个估算心拍。”'),
 ('02:00','留时间观察','两分钟后仍会平稳循环。需要收尾时，在设置里结束呼吸、保留生机。')]
for i,(stamp,action,voice) in enumerate(rows):
    y=316+i*33
    word(35,y,stamp,10.5,'B' if i==0 else 'EB',green,47)
    word(90,y,action,10.5,'B',ink,99)
    word(187,y,voice,10,'CN',ink,W-222)
    rule(y+11)
word(35,526,'投影前检查',15,'B',pine)
word(W-35,525,'摄像头预览默认关闭',9.5,'CN',soft,right=True)
for i,(title,lines) in enumerate([
 ('Apple Watch 心率',[
 '在 iPhone 和手表上打开 HeartCast，手表点 Start。',
 'Mac Chrome 中点击心率，连接手机广播的设备。',
 '显示「实时」且收包计数递增，再介绍实测心率。']),
 ('Mac 摄像头与手部',[
 '选择镜头并开启，让头、双肩和双手一起入镜。',
 '「手腕 2/2」代表手臂可跟随。稍微抬手并分开',
 '指尖，看到「双手 2/2」再展示五指和翻掌。'])]):
    x=35+i*269
    word(x,553,title,11,'B',green)
    for j,s in enumerate(lines):word(x,573+17*j,s,9.8,'CN',ink,255)
band(35,628,W-70,89,fog)
word(48,650,'现场备用方案',11,'B',pine)
word(48,671,'心率中断时，自动呼吸仍继续。可重新连接或返回模拟。镜头不可用时，保留静坐人物。',10,'CN',ink,495)
word(48,688,'网页无法运行时，播放演示包内的备用视频。请说明视频采用 72 BPM 模拟心率和模拟呼吸。',10,'CN',ink,495)
word(48,705,'心率只提供 BPM。页面没有测量真实呼吸，也没有获取逐拍心电信号。',9.6,'B',copper,495)
word(35,746,'临场操作',11,'B',pine)
word(108,746,'A 暂停或继续      H 隐藏或显示界面      F 全屏      Esc 返回      回转箭头重置场景',10,'CN',ink,451)
word(35,770,'手动示范',11,'B',pine)
word(108,770,'按住空格吸气，松开呼气。短吸两秒也能完成一次往返。再按 A 恢复自动。',10,'CN',ink,451)
rule(792)
word(35,813,'林湖共息    /    汇报者用',8.5,'CN',soft)
cite(355,'HeartCast 使用说明','https://www.heartcast.app/faq-help-support-issues/')
cite(462,'Chrome 蓝牙说明','https://developer.chrome.com/docs/capabilities/bluetooth')
word(W-35,813,'01',9,'EB',green,right=True)
c.showPage();c.save()
reader=PdfReader(PDF)
assert len(reader.pages)==1
p=reader.pages[0]
assert len(p.images)==3 and len(p.get('/Annots',[]))==2
txt=p.extract_text()
for token in ['林湖共息','自动呼吸','手腕 2/2','指尖','模拟心率','摄像头','72 BPM']:
    assert token in txt,token
print('A4',len(txt),'characters, 3 scene stills, 2 links,',PDF.stat().st_size,'bytes')

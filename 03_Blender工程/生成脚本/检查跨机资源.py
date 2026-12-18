"""Run with Blender 4.5 LTS from any checkout. Does not save the scene."""
import bpy
from pathlib import Path
import hashlib

root = Path(__file__).resolve().parents[1]
main = root / "场景总装/湖畔_岩岸_v014.blend"
sources = [
    root / "素材_v007/写实草/source/Grass_For_Games.blend",
    root / "素材_v007/蕨类/模型/fern bush/Fern Bush .fbx",
    root / "素材_v007/蕨类/textures/PM3D_ZSphere_1_TXTR.png",
    root / "烘焙_v013/plates.exr",
    *(root / "素材_v006" / (name + ".jpg") for name in ("Diffuse", "Displacement", "Rough")),
]
for path in [main, *sources]:
    with path.open("rb") as stream:
        if stream.read(40).startswith(b"version https://git-lfs"):
            raise RuntimeError("请先在仓库根目录运行 git lfs pull")

bpy.ops.wm.open_mainfile(filepath=str(main), load_ui=False, use_scripts=False)
scene = bpy.context.scene
if not scene.camera or not bpy.data.objects:
    raise RuntimeError("场景或主镜头缺失")
for path in set(bpy.utils.blend_paths(absolute=False, packed=False)):
    resolved = Path(bpy.path.abspath(path)).resolve()
    if not path.startswith("//") or not resolved.is_relative_to(root) or not resolved.exists():
        raise RuntimeError("外部依赖异常 " + path)
for scene in bpy.data.scenes:
    if not scene.render.filepath.startswith("//"):
        raise RuntimeError("渲染路径未相对化")
count = 0
for image in bpy.data.images:
    if image.source != "FILE":
        continue
    if not image.filepath.startswith("//") or not image.packed_file:
        raise RuntimeError("贴图路径或打包异常 " + image.name)
    if min(image.size) < 1 or len(image.pixels) == 0:
        raise RuntimeError("贴图解码失败 " + image.name)
    original = Path(bpy.path.abspath(image.filepath))
    if original.is_file() and hashlib.sha256(original.read_bytes()).digest() != hashlib.sha256(image.packed_file.data).digest():
        print("注意，外部贴图与内嵌版本不同", image.name)
    count += 1
bpy.ops.file.report_missing_files()
print("CHECK OK", bpy.app.version_string, "objects", len(bpy.data.objects),
      "packed images", count, "libraries", len(bpy.data.libraries), "output", scene.render.filepath)

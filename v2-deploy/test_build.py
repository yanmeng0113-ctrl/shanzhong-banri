import base64
import ast
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile
import unittest


class BuildTest(unittest.TestCase):
    def test_boot_resource_list_matches_preload_code(self):
        """首屏与延迟资源均须受构建输入检查保护，地图回退也不得遗漏。"""
        project = Path(__file__).resolve().parent.parent
        source = (project / 'v2/js/main.js').read_text(encoding='utf-8').split('\nconst $=', 1)[0]
        look = (project / 'v2/js/look.js').read_text(encoding='utf-8').split('const choices=[', 1)[1].split('];', 1)[0]
        fish = (project / 'v2/js/fishing.js').read_text(encoding='utf-8').split('const FISH=[', 1)[1].split('];', 1)[0]
        looks = re.findall(r"\bid:'([^']+)'", look)
        fish_ids = re.findall(r"\bid:'([^']+)'", fish)
        self.assertTrue(looks and fish_ids)
        program = r'''
const vm=require('node:vm'),fs=require('node:fs');
const input=JSON.parse(fs.readFileSync(0,'utf8')), found=new Set(),maps={};
const mapContext={window:{}};vm.runInNewContext(input.maps,mapContext);Object.assign(maps,mapContext.window.MAPS);
let saved=null;
class Scene {constructor(){this.load={imageLoadType:'XHR',on(){},image(k,p){found.add(p)},spritesheet(k,p){found.add(p)}};this.scale={width:1,height:1};this.add={text(){return {setOrigin(){return this},setText(){}}}}}}
const c={Phaser:{Scene},MAPS:maps,Dialog:{NPC:vm.runInNewContext('('+input.npc+')')},Look:{choices:input.looks.map(id=>({id}))},FISH:input.fish.map(id=>({id})),Game:{lastLocation(){return saved?{map:saved}:null}},window:{},document:{getElementById(){return {}}}};
vm.createContext(c);vm.runInContext(input.source+'\nglobalThis.Boot=BootScene;globalThis.mapFiles=mapAssets;globalThis.activities=activityAssets;',c);
const descriptors=[];
for(const id of Object.keys(maps)){saved=id;new c.Boot().preload();for(const d of c.mapFiles(id)) descriptors.push(d)}
for(const id of ['fishing','muyu','bell','sweep','copy','zen','rain','taiji','herb','dan','star','qin','jingshi','hut','field','trail']) for(const d of c.activities(id)) descriptors.push(d);
for(const d of descriptors){if(!d.key||!d.url)throw Error('invalid resource descriptor');found.add(d.url);if(d.fallback)found.add(d.fallback)}
for(const id of Object.keys(maps)){const d=c.mapFiles(id)[0];if(d.url!=='assets/map_'+id+'.webp'||d.fallback!=='assets/map_'+id+'.png')throw Error('missing map fallback '+id)}
process.stdout.write(JSON.stringify([...found]));
'''
        result = subprocess.run(['node', '-e', program], input=json.dumps({'source': source, 'looks': looks, 'fish': fish_ids, 'maps': (project/'v2/js/maps.js').read_text(encoding='utf-8'), 'npc': (project/'v2/js/npc.js').read_text(encoding='utf-8').split('const NPC=',1)[1].split(';\nconst $=',1)[0]}),
                                capture_output=True, text=True, encoding='utf-8')
        self.assertEqual(result.returncode, 0, result.stderr)
        found = set(json.loads(result.stdout))
        tree = ast.parse(Path(__file__).with_name('build.py').read_text(encoding='utf-8'))
        constants = {node.targets[0].id: ast.literal_eval(node.value) for node in tree.body
                     if isinstance(node, ast.Assign) and len(node.targets) == 1
                     and isinstance(node.targets[0], ast.Name) and node.targets[0].id.startswith('BOOT_')}
        wanted = {'assets/'+item+'.png' for item in constants['BOOT_DIRECT']+constants['BOOT_MAPS']}
        wanted.update('assets/'+item+'.webp' for item in constants['BOOT_MAPS'])
        wanted.update('assets/spr/'+item+'.png' for item in constants['BOOT_NPC']+constants['BOOT_SPRITES'])
        wanted.update('assets/bg_'+item+'.png' for item in constants['BOOT_BACKGROUNDS'])
        wanted.update('assets/spr/d_'+item+'.png' for item in constants['BOOT_DECOR'])
        wanted.update('assets/fish/fish_'+item+'.png' for item in constants['BOOT_FISH'])
        wanted.update('assets/looks/'+item+'_'+kind+'.png' for item in constants['BOOT_LOOKS'] for kind in constants['BOOT_POSES'])
        wanted.update('assets/'+item+'.png' for item in constants['BOOT_FOOT'])
        wanted.update(constants['BOOT_TRAIL'])
        # Required build inputs cover all runtime stages. Legacy/source-only small
        # sprites may remain in the complete package without blocking first entry.
        self.assertFalse(found - wanted, f'Runtime assets missing build protection: {found - wanted}')
    def make_project(self, tmp):
        root = Path(tmp) / 'sample 项目 🌿'
        src = root / 'v2'
        deploy = root / 'v2-deploy'
        deploy.mkdir(parents=True)
        shutil.copy2(Path(__file__).with_name('build.py'), deploy / 'build.py')
        for directory in ('assets', 'audio', 'data', 'lib', 'texts', 'css', 'js'):
            (src / directory).mkdir(parents=True)
        (src / 'index.html').write_text(
            '<link rel="stylesheet" href="css/style.css">'
            '<script src="lib/phaser.min.js"></script>'
            '<script src="js/main.js"></script>', encoding='utf-8')
        for name, data in {
            'css/style.css': '@font-face{font-family:test;src:url("../assets/font/lxgw-wenkai-subset.woff2")}body{}',
            'js/main.js': 'window.ready=true;',
            'lib/phaser.min.js': 'window.Phaser={};',
            'data/CREDITS.md': 'Public credits',
            'data/copy_lines.json': '{}',
            'texts/daily_lines.json': '{}',
            'texts/qin_lines.json': '{}',
            'texts/qingjing.simp.json': '{}',
            'texts/xiu28.json': '{}',
            'audio/chant/xinjing/manifest.json': '{"segments":[{"src":"seg01.mp3"}]}',
            'audio/chant/wangsheng/manifest.json': '{"segments":[{"src":"../xinjing/seg01.mp3"}]}',
            'audio/chant/qingjing/manifest.json': '{"pending":true,"segments":[{"src":null}]}',
        }.items():
            p = src / name
            p.parent.mkdir(parents=True, exist_ok=True)
            p.write_text(data, encoding='utf-8')
        for name in ('hero_sheet', 'hero_robe_mask', 'hero_sit', 'hero_sit_mask',
                     'hero_lian', 'hero_lian_mask', 'east_ginkgo_front', 'court_south_gate_front',
                     'foot_home_path', 'foot_home_gate_front', 'map_outer', 'map_court',
                     'map_east', 'map_foot', 'map_dao', 'map_home'):
            (src / 'assets' / (name + '.png')).write_bytes(b'example image bytes')
        trail = src / 'assets' / 'trail'
        trail.mkdir()
        for name in ('map_trail', 'mist_sheet', 'frog_sheet', 'mossbeast_sheet'):
            (trail / (name + '.png')).write_bytes(b'trail asset')
        for name in ('map_outer', 'map_court', 'map_east', 'map_foot', 'map_dao', 'map_home', 'map-mist-paper'):
            (src / 'assets' / (name + '.webp')).write_bytes(b'webp image bytes')
        (src / 'assets' / 'looks').mkdir()
        for look in ('m_short', 'm_band', 'f_buns', 'f_long'):
            for kind in ('walk', 'sit', 'exercise'):
                (src / 'assets' / 'looks' / f'{look}_{kind}.png').write_bytes(b'look')
        for name in ('hall', 'bell', 'copy', 'zen', 'rain', 'star', 'qin', 'dan', 'jingshi'):
            (src / 'assets' / f'bg_{name}.png').write_bytes(b'background')
        (src / 'assets' / 'spr').mkdir()
        for name in ('bell', 'ram', 'muyu', 'mallet', 'broom', 'brush', 'ink', 'cushion',
                     'fern_pot', 'leaf_ginkgo', 'leaf_brown', 'leaf_bamboo',
                     'd_grass', 'd_flower_w', 'd_flower_p', 'd_rocks', 'd_shrub',
                     'd_moss', 'd_steps', 'd_fern', 'd_shoots', 'monk', 'master',
                     'cat_sit', 'cat_lie', 'jingchuang', 'xianglu', 'stove', 'plot',
                     'h_seed', 'h_young', 'h_mint', 'h_ju', 'h_ai', 'h_jyh', 'p_tea',
                     'p_sachet', 'p_herb', 'p_seed', 'p_basket', 'daozhang_npc', 'daozhang'):
            (src / 'assets' / 'spr' / f'{name}.png').write_bytes(b'sprite')
        (src / 'assets' / 'fish').mkdir()
        for name in ('jil', 'jin', 'ji', 'qing', 'mo'):
            (src / 'assets' / 'fish' / f'fish_{name}.png').write_bytes(b'fish')
            (src / 'assets' / 'fish' / f'fish_{name}_sil.png').write_bytes(b'silhouette')
        (src / 'assets' / 'fx').mkdir()
        for name in ('fireflies', 'rain'):
            (src / 'assets' / 'fx' / f'{name}.png').write_bytes(b'fx')
        notices = src / 'third-party' / 'pixelfx'
        notices.mkdir(parents=True)
        for name in ('LICENSE', 'NOTICE.md'):
            (notices / name).write_bytes(b'PixelFX ' + name.encode())
        (src / 'lib' / 'PHASER-LICENSE.md').write_bytes(b'Phaser license')
        (src / 'assets' / 'font').mkdir()
        (src / 'assets' / 'font' / 'OFL.txt').write_bytes(b'font license')
        (src / 'assets' / 'font' / 'lxgw-wenkai-subset.woff2').write_bytes(b'font')
        (src / 'audio' / 'chant' / 'xinjing' / 'seg01.mp3').write_bytes(b'audio')
        (src / 'audio' / 'ambient').mkdir()
        (src / 'audio' / 'ambient' / 'rain-loop.mp3').write_bytes(b'rain fixture')
        (src / 'audio' / 'bgm').mkdir()
        (src / 'audio' / 'bgm' / 'xinjing.mp3').write_bytes(b'xinjing fixture')
        (src / 'audio' / 'bgm' / 'xinjing-trim40.mp3').write_bytes(b'trimmed xinjing fixture')
        (src / 'audio' / 'bgm' / 'xinjing-trim40-loop-v2.mp3').write_bytes(b'loop xinjing fixture')
        (src / 'audio' / 'bgm' / 'kongshan-gui.mp3').write_bytes(b'kongshan fixture')
        (src / 'audio' / 'bgm' / 'dabei-loop.mp3').write_bytes(b'dabei fixture')
        for scene in ('home', 'copy', 'outer'):
            (src / 'audio' / 'bgm' / f'{scene}-loop-v1.mp3').write_bytes(scene.encode('ascii'))
        return src, deploy

    def run_build(self, deploy, cwd):
        return subprocess.run([sys.executable, '-B', '-X', 'utf8', str(deploy / 'build.py')],
                              cwd=cwd, capture_output=True, text=True)

    def test_build_uses_its_own_root_and_portable_manifest_paths(self):
        with tempfile.TemporaryDirectory() as tmp:
            src, deploy = self.make_project(tmp)
            asset = (src / 'assets' / 'hero_sheet.png').read_bytes()
            result = self.run_build(deploy, tmp)
            self.assertEqual(result.returncode, 0, result.stderr)
            manifest = json.loads((deploy / 'manifest.json').read_text(encoding='utf-8'))
            files = {item['file']: item for item in manifest}
            self.assertIn('assets/hero_sheet.png', files)
            self.assertIn('texts/qin_lines.json', files)
            rain = (src / 'audio' / 'ambient' / 'rain-loop.mp3').read_bytes()
            self.assertIn('audio/ambient/rain-loop.mp3', files)
            for output in ('site', 'dist'):
                self.assertEqual((deploy / output / 'audio' / 'ambient' / 'rain-loop.mp3').read_bytes(), rain)
                for notice in ('third-party/pixelfx/LICENSE', 'third-party/pixelfx/NOTICE.md'):
                    self.assertEqual((deploy / output / notice).read_bytes(), (src / notice).read_bytes())
            self.assertEqual(base64.b64decode(Path(files['audio/ambient/rain-loop.mp3']['b64']).read_text()), rain)
            for rel in ('audio/bgm/kongshan-gui.mp3', 'audio/bgm/dabei-loop.mp3',
                        'audio/bgm/home-loop-v1.mp3', 'audio/bgm/copy-loop-v1.mp3', 'audio/bgm/outer-loop-v1.mp3'):
                expected = (src / rel).read_bytes()
                self.assertIn(rel, files)
                self.assertEqual(files[rel]['sha'], hashlib.sha1(expected).hexdigest())
                for output in ('site', 'dist'):
                    self.assertEqual((deploy / output / rel).read_bytes(), expected)
                self.assertEqual(base64.b64decode(Path(files[rel]['b64']).read_text()), expected)
            self.assertEqual((deploy / 'site' / 'assets' / 'hero_sheet.png').read_bytes(), asset)
            self.assertEqual((deploy / 'site' / 'assets' / 'east_ginkgo_front.png').read_bytes(),
                             (src / 'assets' / 'east_ginkgo_front.png').read_bytes())
            self.assertEqual((deploy / 'site' / 'assets' / 'court_south_gate_front.png').read_bytes(),
                             (src / 'assets' / 'court_south_gate_front.png').read_bytes())
            self.assertEqual((deploy / 'dist' / 'assets' / 'hero_sheet.png').read_bytes(), asset)
            self.assertEqual(files['assets/hero_sheet.png']['sha'], hashlib.sha1(asset).hexdigest())
            self.assertEqual(base64.b64decode(Path(files['assets/hero_sheet.png']['b64']).read_text()), asset)
            html = (deploy / 'site' / 'index.html').read_text(encoding='utf-8')
            self.assertIn('window.ready=true;', html)

    def test_source_notes_stay_private_and_notice_bytes_are_preserved(self):
        with tempfile.TemporaryDirectory() as tmp:
            src, deploy = self.make_project(tmp)
            private = ('audio/bgm/README.md', 'audio/chant/README.md', 'data/sources.md')
            for rel in private:
                (src / rel).write_bytes(b'internal-only')
                for output in ('site', 'dist'):
                    old = deploy / output / rel
                    old.parent.mkdir(parents=True, exist_ok=True)
                    old.write_bytes(b'previous build')
            result = self.run_build(deploy, tmp)
            self.assertEqual(result.returncode, 0, result.stderr)
            manifest = json.loads((deploy / 'manifest.json').read_text(encoding='utf-8'))
            files = {item['file']: item for item in manifest}
            for rel in private:
                self.assertEqual((src / rel).read_bytes(), b'internal-only')
                self.assertNotIn(rel, files)
                self.assertFalse((deploy / 'b64' / (rel.replace('/', '__') + '.b64')).exists())
                for output in ('site', 'dist'):
                    self.assertFalse((deploy / output / rel).exists())
            for rel in ('data/CREDITS.md', 'assets/font/OFL.txt', 'lib/PHASER-LICENSE.md',
                        'third-party/pixelfx/LICENSE', 'third-party/pixelfx/NOTICE.md'):
                expected = (src / rel).read_bytes()
                self.assertIn(rel, files)
                self.assertEqual(base64.b64decode(Path(files[rel]['b64']).read_bytes()), expected)
                for output in ('site', 'dist'):
                    self.assertEqual((deploy / output / rel).read_bytes(), expected)

    def test_rejected_hum_candidates_are_not_published(self):
        """已否决素材保留在源码，构建产物仅排除指定音频子树。"""
        with tempfile.TemporaryDirectory() as tmp:
            src, deploy = self.make_project(tmp)
            samples = {
                'audio/hum-candidates/rejected.mp3': b'rejected-audio',
                'audio/hum-candidates/nested/source.txt': b'rejected-source',
                'audio/other/hum-candidates/keep.mp3': b'other-audio',
                'assets/hum-candidates/keep.png': b'other-asset',
            }
            for rel, data in samples.items():
                file = src / rel
                file.parent.mkdir(parents=True, exist_ok=True)
                file.write_bytes(data)

            result = self.run_build(deploy, tmp)
            self.assertEqual(result.returncode, 0, result.stderr)
            manifest = json.loads((deploy / 'manifest.json').read_text(encoding='utf-8'))
            files = {item['file']: item for item in manifest}
            rejected = [rel for rel in samples if rel.startswith('audio/hum-candidates/')]
            for rel in rejected:
                self.assertEqual((src / rel).read_bytes(), samples[rel], '不得删除源素材')
                self.assertNotIn(rel, files)
                for output in ('site', 'dist'):
                    self.assertFalse((deploy / output / rel).exists(), f'{output} 泄漏 {rel}')
                self.assertFalse((deploy / 'b64' / (rel.replace('/', '__') + '.b64')).exists())
            for rel in ('audio/chant/xinjing/seg01.mp3', 'audio/other/hum-candidates/keep.mp3',
                        'assets/hum-candidates/keep.png'):
                self.assertIn(rel, files)
                expected = (src / rel).read_bytes()
                for output in ('site', 'dist'):
                    self.assertEqual((deploy / output / rel).read_bytes(), expected)
                self.assertEqual(base64.b64decode(Path(files[rel]['b64']).read_text()), expected)

    def test_encoded_source_only_chant_url_rejected_before_output_changes(self):
        with tempfile.TemporaryDirectory() as tmp:
            src, deploy = self.make_project(tmp)
            encoded = src / 'audio/bgm/xinjing%2Dtrim40-loop-v2.mp3'
            encoded.write_bytes(b'encoded filename')
            (src / 'audio/chant/xinjing/manifest.json').write_text(
                '{"segments":[{"src":"../../bgm/xinjing%2Dtrim40-loop-v2.mp3"}]}', encoding='utf-8')
            for output in ('dist', 'site', 'b64'):
                (deploy / output).mkdir()
                (deploy / output / 'sentinel').write_text('previous', encoding='utf-8')
            (deploy / 'manifest.json').write_text('previous', encoding='utf-8')
            result = self.run_build(deploy, tmp)
            self.assertNotEqual(result.returncode, 0)
            self.assertIn('source-only', result.stderr)
            for output in ('dist', 'site', 'b64'):
                self.assertEqual((deploy / output / 'sentinel').read_text(encoding='utf-8'), 'previous')
            self.assertEqual((deploy / 'manifest.json').read_text(encoding='utf-8'), 'previous')

    def test_encoded_relative_chant_url_resolves_to_published_file(self):
        with tempfile.TemporaryDirectory() as tmp:
            src, deploy = self.make_project(tmp)
            target = src / 'audio/chant/xinjing/with space.mp3'
            target.write_bytes(b'valid')
            (src / 'audio/chant/wangsheng/manifest.json').write_text(
                '{"segments":[{"src":"../xinjing/with%20space.mp3"}]}', encoding='utf-8')
            result = self.run_build(deploy, tmp)
            self.assertEqual(result.returncode, 0, result.stderr)
            self.assertEqual((deploy / 'site/audio/chant/xinjing/with space.mp3').read_bytes(), b'valid')

    def test_chant_url_rejects_unsupported_url_components(self):
        for url in ('/audio/chant/xinjing/seg01.mp3', 'https://example.invalid/a.mp3',
                    '//example.invalid/a.mp3', 'seg01.mp3?x=1', 'seg01.mp3#part'):
            with self.subTest(url=url), tempfile.TemporaryDirectory() as tmp:
                src, deploy = self.make_project(tmp)
                (src / 'audio/chant/xinjing/manifest.json').write_text(
                    json.dumps({'segments': [{'src': url}]}), encoding='utf-8')
                result = self.run_build(deploy, tmp)
                self.assertNotEqual(result.returncode, 0)
                self.assertIn('Unsupported chant URL', result.stderr)

    def test_loop_xinjing_is_source_only_and_not_required(self):
        with tempfile.TemporaryDirectory() as tmp:
            src, deploy = self.make_project(tmp)
            rel = 'audio/bgm/xinjing-trim40-loop-v2.mp3'
            source = src / rel
            original = source.read_bytes()
            result = self.run_build(deploy, tmp)
            self.assertEqual(result.returncode, 0, result.stderr)
            files = {item['file'] for item in json.loads((deploy / 'manifest.json').read_text(encoding='utf-8'))}
            self.assertNotIn(rel, files)
            self.assertEqual(source.read_bytes(), original)
            for output in ('site', 'dist'):
                self.assertFalse((deploy / output / rel).exists())
            self.assertFalse((deploy / 'b64' / (rel.replace('/', '__') + '.b64')).exists())
            self.assertIn('audio/chant/xinjing/seg01.mp3', files)
            chant = src / 'audio/chant/xinjing/manifest.json'
            original_manifest = chant.read_text(encoding='utf-8')
            chant.write_text('{"segments":[{"src":"../../bgm/xinjing-trim40-loop-v2.mp3"}]}', encoding='utf-8')
            rejected = self.run_build(deploy, tmp)
            self.assertNotEqual(rejected.returncode, 0)
            self.assertIn('source-only', rejected.stderr)
            chant.write_text(original_manifest, encoding='utf-8')
            source.unlink()
            result = self.run_build(deploy, tmp)
            self.assertEqual(result.returncode, 0, result.stderr)

    def test_retired_bgm_stays_in_source_but_not_in_any_output(self):
        """排除三份已退出运行时的旧心经，保留当前音轨及源文件。"""
        with tempfile.TemporaryDirectory() as tmp:
            src, deploy = self.make_project(tmp)
            retired = ('audio/bgm/xinjing.mp3', 'audio/bgm/xinjing-trim40.mp3', 'audio/bgm/xinjing-trim40-loop-v2.mp3')
            originals = {rel: (src / rel).read_bytes() for rel in retired}
            other = src / 'audio/bgm/other-original.mp3'
            other.write_bytes(b'not-retired')
            result = self.run_build(deploy, tmp)
            self.assertEqual(result.returncode, 0, result.stderr)
            files = {item['file']: item for item in json.loads((deploy / 'manifest.json').read_text(encoding='utf-8'))}
            for rel in retired:
                self.assertEqual((src / rel).read_bytes(), originals[rel])
                self.assertFalse(rel in files, 'retired source audio must not be published')
                for output in ('site', 'dist'):
                    self.assertFalse((deploy / output / rel).exists())
                self.assertFalse((deploy / 'b64' / (rel.replace('/', '__') + '.b64')).exists())
            for rel in ('audio/bgm/kongshan-gui.mp3',
                        'audio/bgm/dabei-loop.mp3', 'audio/bgm/other-original.mp3'):
                expected = (src / rel).read_bytes()
                self.assertIn(rel, files)
                for output in ('site', 'dist'):
                    self.assertEqual((deploy / output / rel).read_bytes(), expected)
                self.assertEqual(base64.b64decode(Path(files[rel]['b64']).read_text()), expected)

    def test_retired_bgm_is_not_a_required_runtime_input(self):
        with tempfile.TemporaryDirectory() as tmp:
            src, deploy = self.make_project(tmp)
            for name in ('xinjing.mp3', 'xinjing-trim40.mp3', 'xinjing-trim40-loop-v2.mp3'):
                (src / 'audio/bgm' / name).unlink()
            result = self.run_build(deploy, tmp)
            self.assertEqual(result.returncode, 0, result.stderr)

    def test_manifest_cannot_reference_excluded_bgm_or_destroy_previous_output(self):
        with tempfile.TemporaryDirectory() as tmp:
            src, deploy = self.make_project(tmp)
            (src / 'audio/chant/xinjing/manifest.json').write_text(
                '{"segments":[{"src":"../../bgm/xinjing.mp3"}]}', encoding='utf-8')
            (deploy / 'site').mkdir()
            sentinel = deploy / 'site/sentinel'
            sentinel.write_text('previous output', encoding='utf-8')
            (deploy / 'manifest.json').write_text('previous manifest', encoding='utf-8')
            result = self.run_build(deploy, tmp)
            self.assertNotEqual(result.returncode, 0)
            self.assertIn('source-only', result.stderr)
            self.assertEqual(sentinel.read_text(encoding='utf-8'), 'previous output')
            self.assertEqual((deploy / 'manifest.json').read_text(encoding='utf-8'), 'previous manifest')

    @unittest.skipUnless(os.name == 'nt', 'Windows junction path semantics')
    def test_excluded_audio_reference_via_windows_project_junction(self):
        with tempfile.TemporaryDirectory() as tmp:
            src, deploy = self.make_project(tmp)
            alias = Path(tmp) / 'alias 工作区'
            self.assertTrue(src.parent.resolve().is_relative_to(Path(tmp).resolve()))
            created = subprocess.run(
                ['cmd', '/c', 'mklink', '/J', str(alias), str(src.parent)],
                capture_output=True)
            self.assertEqual(created.returncode, 0, 'temporary junction setup failed')
            try:
                self.assertTrue(alias.is_junction())
                self.assertEqual(alias.resolve(), src.parent.resolve())
                (src / 'audio/chant/xinjing/manifest.json').write_text(
                    '{"segments":[{"src":"../../bgm/xinjing.mp3"}]}', encoding='utf-8')
                (deploy / 'site').mkdir()
                sentinel = deploy / 'site/sentinel'
                sentinel.write_text('previous output', encoding='utf-8')
                result = self.run_build(alias / 'v2-deploy', tmp)
                self.assertNotEqual(result.returncode, 0)
                self.assertIn('source-only', result.stderr)
                self.assertEqual(sentinel.read_text(encoding='utf-8'), 'previous output')
            finally:
                if alias.is_junction():
                    os.rmdir(alias)

    def test_excluded_file_symlink_is_rejected_without_excluding_its_target(self):
        with tempfile.TemporaryDirectory() as tmp:
            src, deploy = self.make_project(tmp)
            target = src / 'audio/bgm/other-original.mp3'
            target.write_bytes(b'allowed target audio')
            alias = src / 'audio/bgm/xinjing.mp3'
            alias.unlink()
            try:
                alias.symlink_to(target.name)
            except OSError as error:
                if os.name == 'nt' and error.winerror == 1314:
                    self.skipTest('file symlink privilege unavailable; no settings changed')
                raise
            manifest = src / 'audio/chant/xinjing/manifest.json'
            manifest.write_text('{"segments":[{"src":"../../bgm/xinjing.mp3"}]}', encoding='utf-8')
            (deploy / 'site').mkdir()
            sentinel = deploy / 'site/sentinel'
            sentinel.write_text('previous output', encoding='utf-8')
            result = self.run_build(deploy, tmp)
            self.assertNotEqual(result.returncode, 0)
            self.assertIn('source-only', result.stderr)
            self.assertEqual(sentinel.read_text(encoding='utf-8'), 'previous output')
            manifest.write_text('{"segments":[{"src":"../../bgm/other-original.mp3"}]}', encoding='utf-8')
            result = self.run_build(deploy, tmp)
            self.assertEqual(result.returncode, 0, result.stderr)
            files = {item['file'] for item in json.loads((deploy / 'manifest.json').read_text(encoding='utf-8'))}
            self.assertIn('audio/bgm/other-original.mp3', files)
            self.assertNotIn('audio/bgm/xinjing.mp3', files)
            self.assertEqual((deploy / 'site/audio/bgm/other-original.mp3').read_bytes(), target.read_bytes())
            self.assertTrue(alias.is_symlink(), 'source link must remain intact')

    @unittest.skipUnless(os.name == 'nt', 'Windows audio directory junction semantics')
    def test_excluded_reference_via_audio_directory_junction(self):
        for relative in ('audio', 'audio/bgm'):
            with self.subTest(directory=relative), tempfile.TemporaryDirectory() as tmp:
                src, deploy = self.make_project(tmp)
                alias = src / relative
                target = Path(tmp) / 'detached audio'
                temp_root = Path(tmp).resolve()
                self.assertTrue(alias.resolve().is_relative_to(temp_root))
                self.assertTrue(target.resolve().is_relative_to(temp_root))
                alias.rename(target)
                created = subprocess.run(
                    ['cmd', '/c', 'mklink', '/J', str(alias), str(target)], capture_output=True)
                self.assertEqual(created.returncode, 0, 'temporary audio junction setup failed')
                try:
                    self.assertTrue(alias.is_junction())
                    self.assertEqual(alias.resolve(), target.resolve())
                    (src / 'audio/chant/xinjing/manifest.json').write_text(
                        '{"segments":[{"src":"../../bgm/xinjing.mp3"}]}', encoding='utf-8')
                    (deploy / 'site').mkdir()
                    sentinel = deploy / 'site/sentinel'
                    sentinel.write_text('previous output', encoding='utf-8')
                    result = self.run_build(deploy, tmp)
                    self.assertNotEqual(result.returncode, 0)
                    self.assertIn('source-only', result.stderr)
                    self.assertEqual(sentinel.read_text(encoding='utf-8'), 'previous output')
                finally:
                    if alias.is_junction():
                        os.rmdir(alias)
                    self.assertTrue(target.resolve().is_relative_to(temp_root))
                    self.assertTrue(alias.resolve().is_relative_to(temp_root))
                    target.rename(alias)

    def test_missing_input_fails_without_touching_previous_output(self):
        missing = ('data/CREDITS.md', 'assets', 'audio', 'data', 'lib', 'texts', 'index.html',
                   'css/style.css', 'js/main.js', 'lib/phaser.min.js',
                   'assets/hero_sheet.png', 'assets/east_ginkgo_front.png', 'assets/court_south_gate_front.png',
                   'assets/foot_home_path.png', 'assets/foot_home_gate_front.png',
                   'assets/trail/map_trail.png', 'assets/trail/mist_sheet.png',
                   'assets/map_foot.png', 'assets/map_foot.webp', 'assets/map_outer.webp', 'assets/map-mist-paper.webp',
                   'assets/map_court.webp', 'assets/map_east.webp', 'assets/map_dao.webp', 'assets/map_home.png', 'assets/map_home.webp', 'assets/looks/m_short_walk.png', 'assets/bg_hall.png',
                   'assets/spr/broom.png', 'assets/spr/d_fern.png', 'assets/spr/daozhang.png',
                   'assets/fish/fish_ji.png', 'assets/font/lxgw-wenkai-subset.woff2', 'data/copy_lines.json',
                   'assets/fish/fish_ji_sil.png', 'assets/fx/fireflies.png', 'assets/fx/rain.png',
                   'assets/font/OFL.txt', 'third-party/pixelfx/LICENSE', 'third-party/pixelfx/NOTICE.md',
                   'texts/qin_lines.json', 'audio/ambient/rain-loop.mp3',
                   'audio/bgm/kongshan-gui.mp3', 'audio/bgm/dabei-loop.mp3', 'audio/chant/xinjing/manifest.json',
                   'audio/bgm/home-loop-v1.mp3', 'audio/bgm/copy-loop-v1.mp3', 'audio/bgm/outer-loop-v1.mp3',
                   'audio/chant/xinjing/seg01.mp3')
        for name in missing:
            with self.subTest(missing=name), tempfile.TemporaryDirectory() as tmp:
                src, deploy = self.make_project(tmp)
                target = src / name
                self.assertTrue(target.resolve().is_relative_to(src.resolve()))
                if target.is_dir():
                    shutil.rmtree(target)
                else:
                    target.unlink()
                for output in ('dist', 'site', 'b64'):
                    d = deploy / output
                    d.mkdir()
                    (d / 'sentinel').write_text('previous output', encoding='utf-8')
                (deploy / 'manifest.json').write_text('previous manifest', encoding='utf-8')
                result = self.run_build(deploy, tmp)
                self.assertNotEqual(result.returncode, 0, f'missing {name} should fail')
                for output in ('dist', 'site', 'b64'):
                    self.assertEqual((deploy / output / 'sentinel').read_text(encoding='utf-8'), 'previous output')
                self.assertEqual((deploy / 'manifest.json').read_text(encoding='utf-8'), 'previous manifest')

    def test_bad_audio_manifest_preserves_previous_output(self):
        for contents in ('{broken', '{"segments":[{"src":"../../../../outside.mp3"}]}'):
            with self.subTest(contents=contents), tempfile.TemporaryDirectory() as tmp:
                src, deploy = self.make_project(tmp)
                (src / 'audio' / 'chant' / 'xinjing' / 'manifest.json').write_text(contents, encoding='utf-8')
                (deploy / 'site').mkdir()
                sentinel = deploy / 'site' / 'sentinel'
                sentinel.write_text('previous output', encoding='utf-8')
                result = self.run_build(deploy, tmp)
                self.assertNotEqual(result.returncode, 0)
                self.assertEqual(sentinel.read_text(encoding='utf-8'), 'previous output')

    def test_index_cache_bust_queries_are_stripped_for_local_files(self):
        with tempfile.TemporaryDirectory() as tmp:
            src, deploy = self.make_project(tmp)
            (src / 'index.html').write_text(
                '<link rel="stylesheet" href="css/style.css?v=20261121-play1">'
                '<script src="lib/phaser.min.js"></script>'
                '<script src="js/main.js?v=20261121-play1"></script>', encoding='utf-8')
            result = self.run_build(deploy, tmp)
            self.assertEqual(result.returncode, 0, result.stderr)
            html = (deploy / 'site' / 'index.html').read_text(encoding='utf-8')
            self.assertIn('window.ready=true;', html)
            self.assertIn('<style>', html)
            self.assertNotIn('href="css/style.css?v=20261121-play1"', html)
            self.assertIn('src="lib/phaser.min.js"', html)
            self.assertIn('assets/trail/map_trail.png', {item['file'] for item in json.loads((deploy/'manifest.json').read_text(encoding='utf-8'))})

    def test_deferred_scripts_use_content_fingerprints_and_preserve_original_bytes(self):
        with tempfile.TemporaryDirectory() as tmp:
            src, deploy = self.make_project(tmp)
            index = src / 'index.html'
            index.write_text(index.read_text(encoding='utf8') +
                '<script type="application/json" id="activityScripts">{"dan":"js/dan.js"}</script>'
                '<script src="js/activity-scripts.js"></script>', encoding='utf8')
            (src / 'js/activity-scripts.js').write_text('window.loaderReady=true;', encoding='utf8')
            script = src / 'js/dan.js'
            outputs = []
            for revision in (b'class DanScene {}\r\n', b'class DanScene { constructor() {} }\n'):
                script.write_bytes(revision)
                result = self.run_build(deploy, tmp)
                self.assertEqual(result.returncode, 0, result.stderr)
                output = 'js/dan.' + hashlib.sha256(revision).hexdigest()[:16] + '.js'
                outputs.append(output)
                manifest = {item['file']: item for item in json.loads((deploy / 'manifest.json').read_text(encoding='utf8'))}
                published_html = (deploy / 'site/index.html').read_text(encoding='utf8')
                self.assertIn('"dan":"' + output + '"', published_html)
                self.assertNotIn(revision.decode().strip(), published_html)
                for folder in ('dist', 'site'):
                    self.assertEqual((deploy / folder / output).read_bytes(), revision)
                    self.assertFalse((deploy / folder / 'js/dan.js').exists())
                self.assertEqual(base64.b64decode(Path(manifest[output]['b64']).read_text()), revision)
                self.assertEqual(manifest[output]['sha'], hashlib.sha1(revision).hexdigest())
                entry_rule = 'public, max-age=0, must-revalidate'
                script_rule = 'public, max-age=31536000, immutable'
                paths = {'/': entry_rule, '/index.html': entry_rule, '/' + output: script_rule}
                cf_headers = (deploy / 'hosting/cloudflare/_headers').read_text(encoding='utf-8')
                self.assertEqual(cf_headers, ''.join(
                    f'{path}\n  Cache-Control: {value}\n\n' for path, value in paths.items()))
                vercel = json.loads((deploy / 'hosting/vercel/vercel.json').read_text(encoding='utf-8'))
                self.assertEqual(vercel['headers'], [
                    {'source': path, 'headers': [{'key': 'Cache-Control', 'value': value}]}
                    for path, value in paths.items()])
                self.assertFalse({'_headers', 'vercel.json'}.intersection(manifest))
            self.assertFalse((deploy / 'site' / outputs[0]).exists())
            script.unlink()
            rejected = self.run_build(deploy, tmp)
            self.assertNotEqual(rejected.returncode, 0)
            self.assertIn('dan.js', rejected.stderr)
            self.assertEqual((deploy / 'site' / outputs[1]).read_bytes(), revision)

    def test_css_relative_resource_urls_ignore_queries_and_non_local_sources(self):
        with tempfile.TemporaryDirectory() as tmp:
            src, deploy = self.make_project(tmp)
            (src / 'css' / 'style.css').write_text(
                "@font-face{src:url(../assets/font/lxgw-wenkai-subset.woff2?v=1)}"
                ".inline{background:url(data:image/png;base64,AA==)}"
                ".remote{background:url(https://example.invalid/art.png)}", encoding='utf-8')
            result = self.run_build(deploy, tmp)
            self.assertEqual(result.returncode, 0, result.stderr)


if __name__ == '__main__':
    unittest.main()

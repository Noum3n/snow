"""Build a standalone pilot without a server or external assets."""
from pathlib import Path
src=Path(__file__).parent/'public'
page=(src/'index.html').read_text()
page=page.replace('<link rel="manifest" href="manifest.webmanifest"><link rel="icon" href="peak.svg">','')
page=page.replace('<img src="peak.svg" alt="">',(src/'peak.svg').read_text().replace('<svg ','<svg style="width:70px;float:right" '))
js=(src/'app.js').read_text().replace("await get('places.json')",(src/'places.json').read_text()).replace("await get('data.json').catch(()=>null)",'null')
(src.parent/'Gdzie-snieg.html').write_text(page.replace('<script src="app.js"></script>','<script>'+js+'</script>'))

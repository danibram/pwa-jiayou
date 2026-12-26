return await withTab('https://www.chinoesfera.com/', async page => {
  const files = [];
  for (let first = 1; first <= 65; first += 3) {
    const batch = await page.evaluate(async start => {
      const read = async n => {
        const response = await fetch('/pdfs/' + n + '.pdf');
        const blob = await response.blob();
        if (!response.ok || await blob.slice(0, 5).text() !== '%PDF-') {
          return { n, status: response.status, url: response.url };
        }
        const data = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result.split(',')[1]);
          reader.onerror = reject;
          reader.readAsDataURL(blob);
        });
        return { n, url: response.url, data };
      };
      return Promise.all([start, start + 1, start + 2].filter(n => n <= 65).map(read));
    }, first);
    files.push(...batch);
  }
  return files;
});

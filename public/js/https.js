// il gioco si apre sempre con la connessione cifrata
if (location.protocol === 'http:' && !/^(localhost|127\.)/.test(location.hostname)) location.replace('https:' + location.href.slice(5));

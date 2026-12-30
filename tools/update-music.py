"""Refreshes data/music.json with top artists from last.fm, keeping any notes.

Needs a free API key (https://www.last.fm/api/account/create) in the LASTFM_API_KEY
environment variable. The key stays on your machine and is never part of the site.
"""
import json
import os
import pathlib
import sys
import urllib.parse
import urllib.request

USER = 'siatas'
LIMIT = 5
TARGET = pathlib.Path(__file__).resolve().parent.parent / 'data' / 'music.json'


def main():
    key = os.environ.get('LASTFM_API_KEY')
    if not key:
        sys.exit('Set LASTFM_API_KEY first. data/music.json is unchanged.')
    query = urllib.parse.urlencode({'method': 'user.gettopartists', 'user': USER, 'api_key': key,
                                    'period': 'overall', 'limit': LIMIT, 'format': 'json'})
    with urllib.request.urlopen(f'https://ws.audioscrobbler.com/2.0/?{query}', timeout=30) as response:
        answer = json.load(response)
    artists = answer.get('topartists', {}).get('artist', [])
    if not artists:
        sys.exit(f"last.fm returned no artists: {answer.get('message', 'empty list')}. data/music.json is unchanged.")
    notes = {a['artist']: a.get('note', '') for a in json.loads(TARGET.read_text(encoding='utf-8'))}
    rows = [{'artist': a['name'], 'url': a['url'], 'note': notes.get(a['name'], '')} for a in artists]
    TARGET.write_text(json.dumps(rows, indent=2, ensure_ascii=False) + '\n', encoding='utf-8', newline='\n')
    print('Wrote', ', '.join(r['artist'] for r in rows))


if __name__ == '__main__':
    main()

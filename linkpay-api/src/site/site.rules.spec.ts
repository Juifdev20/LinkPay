import { BadRequestException } from '@nestjs/common';
import { cleanContent, cleanFaq, cleanHttpsUrl, cleanMessage, cleanRelease, cleanText, isPrivateAddress, sizeLabel } from './site.rules';

describe('site.rules', () => {
  describe('cleanText', () => {
    it('removes tags and keeps the words', () => {
      expect(cleanText('Bonjour <script>alert(1)</script> <b>vous</b>', 200)).toBe('Bonjour alert(1) vous');
    });
    it('refuses a text that is too long, with a clear message', () => {
      expect(() => cleanText('a'.repeat(11), 10, 'Le titre')).toThrow('Le titre est trop long (10 caractères au plus).');
    });
    it('turns nothing into an empty string', () => { expect(cleanText(undefined, 10)).toBe(''); });
  });

  describe('cleanHttpsUrl', () => {
    it('accepts https and refuses http, javascript and links with a password', () => {
      expect(cleanHttpsUrl('https://exemple.com/app.apk', 'Lien')).toBe('https://exemple.com/app.apk');
      expect(() => cleanHttpsUrl('http://exemple.com', 'Lien')).toThrow('doit commencer par https://');
      expect(() => cleanHttpsUrl('javascript:alert(1)', 'Lien')).toThrow(BadRequestException);
      expect(() => cleanHttpsUrl('https://user:pw@exemple.com', 'Lien')).toThrow('ni identifiant');
    });
    it('an empty link means "removed"', () => { expect(cleanHttpsUrl('', 'Lien')).toBe(''); });
  });

  describe('cleanContent', () => {
    it('availability needs real booleans', () => {
      expect(cleanContent('availability', { card: true, autoWithdraw: false, exchange: false, physicalCard: true })).toEqual({ card: true, autoWithdraw: false, exchange: false, physicalCard: true });
      expect(() => cleanContent('availability', { card: 'oui' })).toThrow('Paiement par carte bancaire');
    });
    it('a banner needs an end after its start, and an empty message turns it off', () => {
      expect(() => cleanContent('banner', { message: 'Maintenance', start: '2026-12-27T10:00:00Z', end: '2026-12-27T09:00:00Z' })).toThrow('après son début');
      expect(cleanContent('banner', { message: '   ' })).toEqual({ message: '' });
      expect(cleanContent('banner', { message: '<i>Panne</i>' }).message).toBe('Panne');
    });
    it('status only accepts the three states', () => {
      expect(() => cleanContent('status', { payments: 'ok', topups: 'ok', withdrawals: 'cassé' })).toThrow('Retraits : état invalide');
      expect(cleanContent('status', { payments: 'ok', topups: 'degraded', withdrawals: 'down' })).toEqual({ payments: 'ok', topups: 'degraded', withdrawals: 'down' });
    });
    it('refuses something that is not an object', () => { expect(() => cleanContent('stores', null)).toThrow('Réglage invalide'); });
  });

  describe('cleanRelease', () => {
    const base = { platform: 'android', version: '1.0.0', url: 'https://exemple.com/a.apk', release_date: '2026-12-26' };
    it('accepts a good release', () => { expect(cleanRelease(base)).toMatchObject({ platform: 'android', version: '1.0.0', release_date: '2026-12-26' }); });
    it('refuses a bad version, a missing link and a bad hash', () => {
      expect(() => cleanRelease({ ...base, version: 'bientot' })).toThrow('1.0.0');
      expect(() => cleanRelease({ ...base, url: '' })).toThrow('Indiquez le lien');
      expect(() => cleanRelease({ ...base, sha256: 'abc' })).toThrow('64 caractères');
      expect(() => cleanRelease({ ...base, platform: 'ios' })).toThrow('Android ou Windows');
    });
  });

  describe('cleanFaq / cleanMessage', () => {
    it('a FAQ entry needs a profile, a question and an answer', () => {
      expect(() => cleanFaq({ profile: 'Particulier', question: '', answer: 'x' })).toThrow('Écrivez la question');
      expect(cleanFaq({ profile: 'Particulier', question: 'Q ?', answer: 'R' })).toMatchObject({ published: true, position: 0 });
    });
    it('a visitor message needs a name, a way to reach them and text', () => {
      expect(() => cleanMessage({ name: 'A', reach: 'a@b.cd', message: 'bonjour' })).toThrow('Indiquez votre nom');
      expect(() => cleanMessage({ name: 'Awa', reach: '12', message: 'bonjour' })).toThrow('e-mail ou un numéro');
      expect(cleanMessage({ kind: 'demo', name: 'Awa', reach: '+243 812 345 678', message: 'Une démo svp' })).toMatchObject({ kind: 'demo', name: 'Awa' });
      expect(cleanMessage({ kind: 'newsletter', name: 'Awa', reach: 'awa@exemple.cd' }).message).toBeNull();
    });
  });

  it('knows the private addresses a file link must never reach', () => {
    for (const ip of ['127.0.0.1', '10.0.0.5', '192.168.1.2', '172.20.0.1', '169.254.169.254', '::1', 'fd00::1', '::ffff:127.0.0.1']) expect(isPrivateAddress(ip)).toBe(true);
    for (const ip of ['8.8.8.8', '172.32.0.1', '151.101.1.1']) expect(isPrivateAddress(ip)).toBe(false);
  });

  it('writes sizes the way the site shows them', () => {
    expect(sizeLabel(38 * 1024 * 1024)).toBe('38 Mo');
    expect(sizeLabel(92 * 1024 * 1024)).toBe('92 Mo');
    expect(sizeLabel(5.5 * 1024 * 1024)).toBe('5,5 Mo');
  });
});

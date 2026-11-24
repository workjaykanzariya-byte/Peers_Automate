import { BadRequestException } from '@nestjs/common';
import { ContactMetaService } from './contact-meta.service';

describe('ContactMetaService.validateCustomValues', () => {
  const defs = [
    { key: 'budget', label: 'Budget', fieldType: 'NUMBER', options: [], isRequired: true },
    { key: 'tier', label: 'Tier', fieldType: 'SELECT', options: ['Gold', 'Silver'], isRequired: false },
  ];
  const svc = new ContactMetaService({} as any);
  beforeEach(() => jest.spyOn(svc, 'listCustomFields').mockResolvedValue(defs as any));

  it('coerces numbers and keeps valid select values', async () => {
    await expect(svc.validateCustomValues('o', { budget: '1500', tier: 'Gold' })).resolves.toEqual({ budget: 1500, tier: 'Gold' });
  });
  it('rejects a missing required field', async () => {
    await expect(svc.validateCustomValues('o', {})).rejects.toBeInstanceOf(BadRequestException);
  });
  it('rejects a select value outside the options', async () => {
    await expect(svc.validateCustomValues('o', { budget: 1, tier: 'Bronze' })).rejects.toBeInstanceOf(BadRequestException);
  });
});

import { describe,expect,it } from 'vitest';
import { isBlockedAddress } from '@/lib/ai-url-policy';
import { moderateInteraction } from '@/lib/interaction-moderation';
import { contentInputSchema } from '@/lib/cms-schema';

describe('security boundaries',()=>{
  it.each(['127.0.0.1','10.0.0.1','192.168.1.1','169.254.169.254','::1','fd00::1'])("blocks private address %s",address=>expect(isBlockedAddress(address)).toBe(true));
  it.each(['1.1.1.1','8.8.8.8','2606:4700:4700::1111'])("allows public address %s",address=>expect(isBlockedAddress(address)).toBe(false));
  it('rejects invalid content slugs',()=>expect(contentInputSchema.safeParse({kind:'post',slug:'../bad',title:'x',content:'x',date:'2026-01-01'}).success).toBe(false));
  it('holds risky interactions for review',()=>expect(moderateInteraction({content:'推广合作 https://a.example https://b.example',settings:{mode:'smart',reviewKeywords:['推广合作'],blockedKeywords:[],trustedDomains:[]}}).status).toBe('pending'));
});

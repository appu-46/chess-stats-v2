import { describe, expect, it } from 'vitest'
import { isNoseyPath } from './nosey'

describe('isNoseyPath', () => {
  it('catches the usual places people poke at', () => {
    for (const path of [
      '/admin',
      '/ADMIN/',
      '/admin/users',
      '/wp-admin',
      '/wp-login.php',
      '/.env',
      '/.env.local',
      '/.git/config',
      '/config.json',
      '/admin.php',
      '/backup.zip',
    ]) {
      expect(isNoseyPath(path), path).toBe(true)
    }
  })

  it('leaves ordinary mistyped addresses alone', () => {
    for (const path of [
      '/',
      '',
      '/profil',
      '/games/2026',
      '/administer-x',
      '/my-config',
    ]) {
      expect(isNoseyPath(path), path).toBe(false)
    }
  })
})

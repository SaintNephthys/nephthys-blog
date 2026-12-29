// 공개할 조작 장면만 public/tokuri에 만들 때 쓰는 설정. git이 추적하는 장면 파일(공개 글이 쓰는 것)만 담는다.
import { execFileSync } from 'node:child_process'
import base from './tokuri.config'

const tracked = execFileSync('git', ['ls-files', '-z', '--', 'content/scenes'], { encoding: 'utf8' }).split('\0')

export default { ...base, scenes: tracked.filter((file) => /\.[jt]s$/.test(file)) }

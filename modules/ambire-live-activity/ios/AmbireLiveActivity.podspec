Pod::Spec.new do |s|
  s.name           = 'AmbireLiveActivity'
  s.version        = '1.0.0'
  s.summary        = 'Starts, updates and ends the Lock Screen progress of a bridge'
  s.author         = 'Ambire'
  s.homepage       = 'https://ambire.com'
  s.license        = 'GPL-3.0'
  s.platforms      = { :ios => '16.4' }
  s.source         = { git: '' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'

  s.source_files = '**/*.swift'
end

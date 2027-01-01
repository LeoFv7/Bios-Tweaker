# Run the actual scanner against local in-memory CIM stand-ins.
$ErrorActionPreference='Stop'
function Get-ItemProperty { @{ PEFirmwareType=2 } }
function Get-CimInstance {
    param([string]$ClassName, [string]$Namespace, [string]$Filter)
    switch($ClassName){
        Win32_ComputerSystem { [pscustomobject]@{ Manufacturer=$maker; PCSystemType=1; Model='Fixture' } }
        Win32_BaseBoard { [pscustomobject]@{ Manufacturer=$maker; Product='Test Board'; Version='1.0' } }
        Win32_BIOS { [pscustomobject]@{ Manufacturer='AMI'; SMBIOSBIOSVersion='Test' } }
        Win32_Processor { [pscustomobject]@{ Name='Intel Core i7'; Stepping='2' } }
        Win32_PhysicalMemory { [pscustomobject]@{ SMBIOSMemoryType=34; Capacity=17179869184 } }
        Win32_VideoController { [pscustomobject]@{ Name='Test GPU' } }
        Win32_SystemEnclosure { @{ ChassisTypes=@(3) } }
        Win32_OperatingSystem { @{ LastBootUpTime=[datetime]'2026-01-01' } }
        EnumerationAttribute { @{AttributeName='IntelTurboBoost';CurrentValue='Enabled';PossibleValue=@('Enabled','Disabled')} }
        Lenovo_BiosSetting { @{CurrentSetting='TurboMode,Enabled;[Optional:Enabled,Disabled]'} }
        HP_BIOSEnumeration { @{Name='Turbo Boost';CurrentValue='Enabled';PossibleValues=@('Enabled','Disabled')} }
    }
}
foreach ($maker in 'HP','Dell','Lenovo','ASUS') {
    $report = & "$PSScriptRoot/../desktop/scan.ps1" | ConvertFrom-Json
    if ($report.firmware -ne 2 -or $report.memory.Count -ne 1 -or $report.enclosure[0] -ne 3) { throw 'Incomplete inventory' }
    if ($maker -eq 'ASUS') {
        if ($report.attributes.Count -ne 0) { throw 'Unexpected vendor readings' }
    } elseif ($report.attributes.Count -ne 1 -or $report.attributes[0].value -ne 'Enabled') {
        throw "Failed to read $maker fixture"
    }
    Write-Output "$maker inventory fixture passed"
}
